import request from 'supertest';
import { createApp } from '../src/app';
import { outbox } from '../src/config/mail';
import { Category } from '../src/models';
import { ensureSuperuser } from '../src/services/auth.service';

export const app = createApp();
export const api = () => request(app);

export const PASSWORD = 'test-pass-123';
let counter = 0;

export interface TestUser {
  id: string;
  email: string;
  token: string;
  auth: { Authorization: string };
}

// last code emailed to this address
export function lastCodeFor(email: string) {
  const mail = [...outbox].reverse().find((m) => m.to === email);
  const code = mail?.subject.match(/\d{6}/)?.[0];
  if (!code) throw new Error(`no code was emailed to ${email}`);
  return code;
}

// sign up and confirm the code
export async function registerAs(name: string, email: string): Promise<TestUser> {
  const reg = await api().post('/api/auth/register').send({ name, email, password: PASSWORD });
  if (reg.status !== 201) throw new Error(`register failed: ${reg.status} ${JSON.stringify(reg.body)}`);
  const res = await api().post('/api/auth/verify-email').send({ email, code: lastCodeFor(email) });
  if (res.status !== 200) throw new Error(`verify failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { id: res.body.user._id, email, token: res.body.token, auth: { Authorization: `Bearer ${res.body.token}` } };
}

export async function signUp(name = 'Test User'): Promise<TestUser> {
  return registerAs(name, `user${++counter}.${Date.now()}@test.dev`);
}

// the platform account from SEED_ADMIN_* in test/setup.ts
export async function platformAccount(): Promise<TestUser> {
  const log = console.log;
  console.log = () => {};
  try {
    await ensureSuperuser();
  } finally {
    console.log = log;
  }
  const res = await api()
    .post('/api/auth/login')
    .send({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD });
  return { id: res.body.user._id, email: res.body.user.email, token: res.body.token, auth: { Authorization: `Bearer ${res.body.token}` } };
}

let place = 0;
// far apart so the 200 m duplicate check never kicks in
export function freshSpot() {
  place++;
  return { lng: -0.5 + place * 0.05, lat: 5.0 + place * 0.05 };
}

export async function createResidence(owner: TestUser, name: string, spot = freshSpot(), radiusMeters = 300) {
  const res = await api()
    .post('/api/residences')
    .set(owner.auth)
    .send({ name, ...spot, radiusMeters });
  if (res.status !== 201) throw new Error(`create residence failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { residence: res.body.membership.residence as { _id: string; inviteCode: string; name: string }, spot };
}

export async function joinWithCode(user: TestUser, code: string) {
  const res = await api().post('/api/residences/join').set(user.auth).send({ code });
  if (res.status !== 200) throw new Error(`join failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}

export async function residentsOf(owner: TestUser) {
  const res = await api().get('/api/residence/residents').set(owner.auth);
  return res.body.items as { _id: string; role: string; user: { _id: string } }[];
}

export async function aCategory() {
  const existing = await Category.findOne({ slug: 'test-waste', residence: null });
  if (existing) return existing._id.toString();
  const c = await Category.create({ name: 'Test Waste', slug: 'test-waste', description: 'For tests', icon: 'bin', isActive: true, status: 'approved', residence: null });
  return c._id.toString();
}

export async function fileReport(user: TestUser, title = 'Overflowing bin by the gate') {
  const res = await api()
    .post('/api/reports')
    .set(user.auth)
    .field('title', title)
    .field('description', 'The bin has not been emptied for a week.')
    .field('category', await aCategory())
    .field('location', 'Main gate');
  if (res.status !== 201) throw new Error(`report failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.report as { _id: string; status: string };
}
