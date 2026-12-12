// a residence's own categories: residents suggest them while reporting, the owner approves or adds them
import { beforeAll, describe, expect, it } from 'vitest';
import { Category, Report } from '../src/models';
import { aCategory, api, createResidence, joinWithCode, signUp, type TestUser } from './helpers';

let owner: TestUser;
let resident: TestUser;
let neighbour: TestUser;

beforeAll(async () => {
  owner = await signUp('Category Owner');
  const { residence } = await createResidence(owner, 'Category Court');
  resident = await signUp('Category Resident');
  neighbour = await signUp('Category Neighbour');
  await joinWithCode(resident, residence.inviteCode);
  await joinWithCode(neighbour, residence.inviteCode);
});

function reportWithNewCategory(user: TestUser, name: string, title = 'Broken street light here') {
  return api()
    .post('/api/reports')
    .set(user.auth)
    .field('title', title)
    .field('description', 'It has been off for three nights now.')
    .field('newCategoryName', name)
    .field('newCategoryDescription', 'Lights, poles and wiring')
    .field('newCategoryIcon', 'bulb')
    .field('location', 'Block C');
}

const own = (user: TestUser) => api().get('/api/residence/categories').set(user.auth);
const listIds = async (user: TestUser) =>
  ((await api().get('/api/reports').set(user.auth)).body.items as { _id: string }[]).map((r) => r._id);

describe('suggesting a category while reporting', () => {
  it('keeps the report out of sight until the owner approves the category', async () => {
    const res = await reportWithNewCategory(resident, 'Street Lighting');
    expect(res.status).toBe(201);
    const reportId = res.body.report._id as string;
    expect(res.body.report.category).toMatchObject({ name: 'Street Lighting', status: 'pending', icon: 'bulb' });

    // neighbours can't see, open, upvote or comment on it
    expect(await listIds(neighbour)).not.toContain(reportId);
    expect((await api().get(`/api/reports/${reportId}`).set(neighbour.auth)).status).toBe(404);
    expect((await api().post(`/api/reports/${reportId}/upvote`).set(neighbour.auth)).status).toBe(404);

    // the reporter still finds it in their own list, the owner can open it
    const mine = await api().get('/api/reports?mine=true').set(resident.auth);
    expect(mine.body.items.map((r: { _id: string }) => r._id)).toContain(reportId);
    expect((await api().get(`/api/reports/${reportId}`).set(owner.auth)).status).toBe(200);
    // but nothing happens to it yet
    expect((await api().post(`/api/reports/${reportId}/upvote`).set(owner.auth)).status).toBe(409);

    const pending = (await own(owner)).body.items.find((c: { name: string }) => c.name === 'Street Lighting');
    expect(pending).toMatchObject({ status: 'pending', reportCount: 1 });
    expect(pending.createdBy.name).toBe('Category Resident');
    // the owner's residence view counts it, so the app can show a badge
    expect((await api().get('/api/residence').set(owner.auth)).body.pendingCategoryCount).toBeGreaterThanOrEqual(1);

    expect((await api().post(`/api/residence/categories/${pending._id}/approve`).set(owner.auth)).status).toBe(200);
    expect(await listIds(neighbour)).toContain(reportId);
    expect((await api().post(`/api/reports/${reportId}/upvote`).set(neighbour.auth)).status).toBe(201);

    // and it's now on everyone's list to pick from
    const picks = await api().get('/api/categories').set(neighbour.auth);
    expect(picks.body.items.map((c: { name: string }) => c.name)).toContain('Street Lighting');
  });

  it('a rejected suggestion moves its reports to a real category and disappears', async () => {
    const res = await reportWithNewCategory(resident, 'Loud Music', 'Loud music every night');
    const suggestion = res.body.report.category._id as string;
    const shared = await aCategory();

    const reject = await api().post(`/api/residence/categories/${suggestion}/reject`).set(owner.auth).send({ moveTo: shared });
    expect(reject.status).toBe(204);
    expect(await Category.exists({ _id: suggestion })).toBeNull();
    expect((await Report.findById(res.body.report._id).lean())?.category.toString()).toBe(shared);
    expect(await listIds(neighbour)).toContain(res.body.report._id);
  });

  it("the owner's own suggestion needs no approval", async () => {
    const res = await reportWithNewCategory(owner, 'Potholes', 'Pothole by the main gate');
    expect(res.status).toBe(201);
    expect(res.body.report.category.status).toBe('approved');
    expect(await listIds(neighbour)).toContain(res.body.report._id);
  });

  it("can't reuse a name that already exists, shared or not", async () => {
    const taken = await reportWithNewCategory(resident, 'test waste');
    expect(taken.status).toBe(409);
    expect(await Report.countDocuments({ title: 'Broken street light here', category: null })).toBe(0);
  });

  it('only the owner approves', async () => {
    const res = await reportWithNewCategory(resident, 'Stray Dogs', 'Stray dogs near block A');
    const id = res.body.report.category._id as string;
    expect((await api().post(`/api/residence/categories/${id}/approve`).set(resident.auth)).status).toBe(403);
  });
});

describe("the owner's categories", () => {
  it('are added straight away and only show in this residence', async () => {
    const created = await api().post('/api/residence/categories').set(owner.auth).send({ name: 'Gutters', description: 'Roof gutters' });
    expect(created.status).toBe(201);
    expect(created.body.category).toMatchObject({ status: 'approved' });

    const picks = await api().get('/api/categories').set(resident.auth);
    expect(picks.body.items.map((c: { name: string }) => c.name)).toContain('Gutters');

    const outsider = await signUp('Other Place Owner');
    await createResidence(outsider, 'Other Place');
    const theirs = await api().get('/api/categories').set(outsider.auth);
    expect(theirs.body.items.map((c: { name: string }) => c.name)).not.toContain('Gutters');
  });

  it("residents can't add one directly", async () => {
    expect((await api().post('/api/residence/categories').set(resident.auth).send({ name: 'Sneaky' })).status).toBe(403);
  });

  it("can be hidden, and can't be deleted while reports use them", async () => {
    const res = await reportWithNewCategory(owner, 'Graffiti', 'Graffiti on the wall');
    const id = res.body.report.category._id as string;
    expect((await api().delete(`/api/residence/categories/${id}`).set(owner.auth)).status).toBe(409);
    const hide = await api().patch(`/api/residence/categories/${id}`).set(owner.auth).send({ isActive: false });
    expect(hide.body.category.isActive).toBe(false);
    const picks = await api().get('/api/categories').set(resident.auth);
    expect(picks.body.items.map((c: { name: string }) => c.name)).not.toContain('Graffiti');
  });
});
