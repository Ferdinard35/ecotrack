// the platform account managing everybody else's account
import { beforeAll, describe, expect, it } from 'vitest';
import { Comment, Resident, Report, Residence, User, Vote } from '../src/models';
import { api, createResidence, fileReport, joinWithCode, PASSWORD, platformAccount, signUp, type TestUser } from './helpers';

let platform: TestUser;

beforeAll(async () => {
  platform = await platformAccount();
});

const list = (query = '') => api().get(`/api/console/accounts${query}`).set(platform.auth);
const suspend = (id: string, suspended = true) => api().patch(`/api/console/accounts/${id}`).set(platform.auth).send({ suspended });
const remove = (id: string, confirmEmail: string) => api().delete(`/api/console/accounts/${id}`).set(platform.auth).send({ confirmEmail });

describe('account list', () => {
  it('shows every account except the platform one, with their residence', async () => {
    const owner = await signUp('Listed Owner');
    await createResidence(owner, 'Listed Residence');
    const res = await list('?q=listed');
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({ name: 'Listed Owner', emailVerified: true, suspended: false });
    expect(res.body.items[0].residence).toMatchObject({ name: 'Listed Residence', role: 'owner' });

    const all = await list('?limit=50');
    expect(all.body.items.map((u: { _id: string }) => u._id)).not.toContain(platform.id);
  });

  it('is closed to everyone else', async () => {
    const user = await signUp();
    expect((await api().get('/api/console/accounts').set(user.auth)).status).toBe(403);
  });
});

describe('confirming an email by hand', () => {
  it('lets someone whose code never arrived log in', async () => {
    const email = `no-code-${Date.now()}@example.com`;
    expect((await api().post('/api/auth/register').send({ name: 'No Code', email, password: PASSWORD })).status).toBe(201);
    expect((await api().post('/api/auth/login').send({ email, password: PASSWORD })).status).toBe(403);

    const account = (await list(`?q=${email}`)).body.items[0];
    expect(account.emailVerified).toBe(false);
    const res = await api().post(`/api/console/accounts/${account._id}/confirm-email`).set(platform.auth);
    expect(res.status).toBe(200);
    expect((await api().post('/api/auth/login').send({ email, password: PASSWORD })).status).toBe(200);
    expect((await api().post(`/api/console/accounts/${account._id}/confirm-email`).set(platform.auth)).status).toBe(409);
  });

  it('is only for the platform account', async () => {
    const user = await signUp();
    expect((await api().post(`/api/console/accounts/${user.id}/confirm-email`).set(user.auth)).status).toBe(403);
  });
});

describe('suspending', () => {
  it('locks the person out straight away and can be undone', async () => {
    const user = await signUp('Suspend Me');
    expect((await suspend(user.id)).status).toBe(200);

    // their open session stops working and they can't log back in
    expect((await api().get('/api/auth/me').set(user.auth)).status).toBe(401);
    const login = await api().post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    expect(login.status).toBe(403);
    expect(login.body.details.code).toBe('ACCOUNT_SUSPENDED');
    expect((await list('?filter=suspended')).body.items.map((u: { _id: string }) => u._id)).toContain(user.id);

    expect((await suspend(user.id, false)).status).toBe(200);
    expect((await api().post('/api/auth/login').send({ email: user.email, password: PASSWORD })).status).toBe(200);
  });

  it("the platform account can't be suspended or deleted", async () => {
    expect((await suspend(platform.id)).status).toBe(409);
    expect((await remove(platform.id, platform.email)).status).toBe(409);
  });
});

describe('deleting', () => {
  it('needs the exact email typed in', async () => {
    const user = await signUp();
    expect((await remove(user.id, 'someone@else.dev')).status).toBe(400);
    expect(await User.exists({ _id: user.id })).not.toBeNull();
  });

  it('removes their reports, votes and comments and keeps everyone else’s counts right', async () => {
    const owner = await signUp('Stays');
    const { residence } = await createResidence(owner, 'Delete Residence');
    const leaving = await signUp('Leaves');
    await joinWithCode(leaving, residence.inviteCode);

    const theirs = await fileReport(leaving, 'Report that goes with the account');
    const ownersReport = await fileReport(owner, 'Report that stays behind');
    await api().post(`/api/reports/${ownersReport._id}/upvote`).set(leaving.auth);
    await api().post(`/api/reports/${ownersReport._id}/comments`).set(leaving.auth).send({ body: 'I saw this too' });

    const res = await remove(leaving.id, leaving.email);
    expect(res.status).toBe(200);
    expect(res.body.reportsRemoved).toBe(1);

    expect(await User.exists({ _id: leaving.id })).toBeNull();
    expect(await Report.exists({ _id: theirs._id })).toBeNull();
    expect(await Resident.countDocuments({ user: leaving.id })).toBe(0);
    expect(await Vote.countDocuments({ user: leaving.id })).toBe(0);
    expect(await Comment.countDocuments({ author: leaving.id })).toBe(0);
    const kept = await Report.findById(ownersReport._id).lean();
    expect(kept).toMatchObject({ upvoteCount: 0, commentCount: 0 });
  });

  it('hands a residence to the next member when its owner is deleted', async () => {
    const owner = await signUp('Owner Going');
    const { residence } = await createResidence(owner, 'Hand On Residence');
    const next = await signUp('Next Owner');
    await joinWithCode(next, residence.inviteCode);

    expect((await remove(owner.id, owner.email)).status).toBe(200);
    expect((await Residence.findById(residence._id).lean())?.owner?.toString()).toBe(next.id);
    expect((await Resident.findOne({ user: next.id }).lean())?.role).toBe('owner');
  });

  it('refuses when they are the only member, so no residence is left without an owner', async () => {
    const alone = await signUp('Only Member');
    const { residence } = await createResidence(alone, 'Lonely Residence');
    const res = await remove(alone.id, alone.email);
    expect(res.status).toBe(409);
    expect(await User.exists({ _id: alone.id })).not.toBeNull();
    expect((await Residence.findById(residence._id).lean())?.owner?.toString()).toBe(alone.id);
  });
});
