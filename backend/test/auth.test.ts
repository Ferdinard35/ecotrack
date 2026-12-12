import { describe, expect, it } from 'vitest';
import { outbox } from '../src/config/mail';
import { EmailCode, User } from '../src/models';
import { api, lastCodeFor, PASSWORD, signUp } from './helpers';

const register = (email: string, name = 'Ama Serwaa') => api().post('/api/auth/register').send({ name, email, password: PASSWORD });
const verify = (email: string, code: string) => api().post('/api/auth/verify-email').send({ email, code });
const login = (email: string, password = PASSWORD) => api().post('/api/auth/login').send({ email, password });
const notThis = (code: string) => (code === '000000' ? '111111' : '000000');

describe('sign up with an emailed code', () => {
  it('registering emails a 6-digit code and gives no token yet', async () => {
    const res = await register('ama@test.dev');
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ verificationRequired: true, email: 'ama@test.dev' });

    const mail = outbox.at(-1)!;
    expect(mail.to).toBe('ama@test.dev');
    expect(mail.text).toMatch(/\b\d{6}\b/);
  });

  it('keeps only a hash of the code', async () => {
    const code = lastCodeFor('ama@test.dev');
    const user = await User.findOne({ email: 'ama@test.dev' }).lean();
    const row = await EmailCode.findOne({ user: user!._id }).lean();
    expect(row?.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(row?.codeHash).not.toContain(code);
    expect(user?.emailVerified).toBe(false);
  });

  it("can't log in before confirming", async () => {
    const res = await login('ama@test.dev');
    expect(res.status).toBe(403);
    expect(res.body.details.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('a wrong code is refused', async () => {
    expect((await verify('ama@test.dev', notThis(lastCodeFor('ama@test.dev')))).status).toBe(400);
  });

  it('the right code confirms the account and signs in', async () => {
    const res = await verify('ama@test.dev', lastCodeFor('ama@test.dev'));
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user.email).toBe('ama@test.dev');
    expect(res.body.user.password).toBeUndefined();
    expect((await User.findOne({ email: 'ama@test.dev' }).lean())?.emailVerified).toBe(true);
    expect(await EmailCode.countDocuments()).toBe(0);
    expect((await login('ama@test.dev')).status).toBe(200);
  });

  it('a used code cannot be used again', async () => {
    expect((await verify('ama@test.dev', lastCodeFor('ama@test.dev'))).status).toBe(409);
  });

  it('locks the code after 5 wrong tries', async () => {
    await register('guess@test.dev');
    const code = lastCodeFor('guess@test.dev');
    for (let i = 0; i < 5; i++) expect((await verify('guess@test.dev', notThis(code))).status).toBe(400);
    expect((await verify('guess@test.dev', code)).status).toBe(429);
  });

  it('resend waits a minute between codes and never says if an email exists', async () => {
    expect((await api().post('/api/auth/resend-code').send({ email: 'guess@test.dev' })).status).toBe(429);

    const user = await User.findOne({ email: 'guess@test.dev' }).lean();
    await EmailCode.updateOne({ user: user!._id }, { $set: { sentAt: new Date(Date.now() - 61_000) } });
    expect((await api().post('/api/auth/resend-code').send({ email: 'guess@test.dev' })).status).toBe(200);
    expect((await verify('guess@test.dev', lastCodeFor('guess@test.dev'))).status).toBe(200);

    expect((await api().post('/api/auth/resend-code').send({ email: 'nobody@test.dev' })).status).toBe(200);
  });

  it('refuses the same email twice, whatever the case', async () => {
    expect((await register('AMA@test.dev', 'Copy')).status).toBe(409);
  });

  it('rejects bad input', async () => {
    expect((await api().post('/api/auth/register').send({ name: 'x', email: 'not-an-email', password: '1' })).status).toBe(400);
    expect((await verify('ama@test.dev', '12ab')).status).toBe(400);
  });
});

describe('sessions', () => {
  it('stores a bcrypt hash, never the password', async () => {
    const user = await User.findOne({ email: 'ama@test.dev' }).select('+password').lean();
    expect(user?.password).toMatch(/^\$2[aby]\$/);
    expect(user?.password).not.toContain(PASSWORD);
  });

  it('a wrong password is a plain 401 either way', async () => {
    expect((await login('ama@test.dev', 'wrong-password')).status).toBe(401);
    expect((await login('nobody@test.dev', 'wrong-password')).status).toBe(401);
  });

  it('issues tokens that last 30 days', async () => {
    const { token } = await signUp();
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    expect(payload.exp - payload.iat).toBe(30 * 24 * 60 * 60);
  });

  it('needs a valid token for /me', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await api().get('/api/auth/me').set('Authorization', 'Bearer nonsense')).status).toBe(401);
    const user = await signUp();
    const me = await api().get('/api/auth/me').set(user.auth);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(user.email);
    expect(me.body.membership).toBeNull();
  });

  it('changing the password signs out old tokens', async () => {
    const user = await signUp();
    const res = await api().patch('/api/auth/password').set(user.auth).send({ currentPassword: PASSWORD, newPassword: 'another-pass-456' });
    expect(res.status).toBe(200);
    expect((await api().get('/api/auth/me').set(user.auth)).status).toBe(401);
    expect((await api().get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`)).status).toBe(200);
  });
});
