import { beforeAll, describe, expect, it } from 'vitest';
import { api, createResidence, fileReport, joinWithCode, residentsOf, signUp, type TestUser } from './helpers';

let owner: TestUser;
let resident: TestUser;
let neighbour: TestUser;
let outsider: TestUser;

beforeAll(async () => {
  owner = await signUp('Report Owner');
  resident = await signUp('Report Resident');
  neighbour = await signUp('Report Neighbour');
  outsider = await signUp('Other Residence');
  const { residence } = await createResidence(owner, 'Reports Residence');
  await joinWithCode(resident, residence.inviteCode);
  await joinWithCode(neighbour, residence.inviteCode);
  await createResidence(outsider, 'Somewhere Else');
});

describe('reports', () => {
  it('needs a residence before you can report', async () => {
    const loner = await signUp();
    const res = await api().get('/api/reports').set(loner.auth);
    expect(res.status).toBe(403);
    expect(res.body.details.code).toBe('NO_RESIDENCE');
  });

  it('validates the report fields', async () => {
    const res = await api().post('/api/reports').set(resident.auth).field('title', 'bad').field('description', 'short');
    expect(res.status).toBe(400);
  });

  it('only shows reports from your own residence', async () => {
    const report = await fileReport(resident);
    expect((await api().get(`/api/reports/${report._id}`).set(neighbour.auth)).status).toBe(200);
    expect((await api().get(`/api/reports/${report._id}`).set(outsider.auth)).status).toBe(404);

    const list = await api().get('/api/reports').set(outsider.auth);
    expect(list.body.items.map((r: { _id: string }) => r._id)).not.toContain(report._id);
  });

  it('one upvote per person, and the most upvoted comes first', async () => {
    const quiet = await fileReport(resident, 'Litter behind the market');
    const loud = await fileReport(resident, 'Burning rubbish every evening');

    expect((await api().post(`/api/reports/${loud._id}/upvote`).set(neighbour.auth)).status).toBe(201);
    expect((await api().post(`/api/reports/${loud._id}/upvote`).set(neighbour.auth)).status).toBe(409);
    expect((await api().post(`/api/reports/${loud._id}/upvote`).set(owner.auth)).status).toBe(201);

    const list = await api().get('/api/reports').set(resident.auth);
    const ids = list.body.items.map((r: { _id: string }) => r._id);
    expect(ids.indexOf(loud._id)).toBeLessThan(ids.indexOf(quiet._id));

    expect((await api().delete(`/api/reports/${loud._id}/upvote`).set(neighbour.auth)).status).toBe(200);
    expect((await api().delete(`/api/reports/${loud._id}/upvote`).set(neighbour.auth)).status).toBe(404);
  });

  it('follows the status workflow and keeps a history', async () => {
    const report = await fileReport(resident, 'Water pipe leaking for days');
    const move = (status: string) => api().patch(`/api/reports/${report._id}/status`).set(owner.auth).send({ status, note: `Now ${status}` });

    expect((await move('resolved')).status).toBe(409); // pending can't jump to resolved
    expect((await move('verified')).status).toBe(200);
    expect((await move('in_progress')).status).toBe(200);
    expect((await move('resolved')).status).toBe(200);

    const history = await api().get(`/api/reports/${report._id}/history`).set(resident.auth);
    expect(history.status).toBe(200);
    const items = history.body.items ?? history.body;
    expect(items.length).toBeGreaterThanOrEqual(3);
  });

  it('a resolved report is locked for the reporter', async () => {
    const report = await fileReport(resident, 'Streetlight broken at junction');
    for (const status of ['verified', 'resolved']) {
      await api().patch(`/api/reports/${report._id}/status`).set(owner.auth).send({ status });
    }
    const edit = await api().patch(`/api/reports/${report._id}`).set(resident.auth).field('title', 'Changing the title now');
    expect(edit.status).toBe(409);
    expect((await api().delete(`/api/reports/${report._id}`).set(resident.auth)).status).toBe(409);
  });

  it('residents can comment, outsiders cannot', async () => {
    const report = await fileReport(resident, 'Gutter full of plastic bottles');
    const add = await api().post(`/api/reports/${report._id}/comments`).set(neighbour.auth).send({ body: 'Saw this too this morning.' });
    expect(add.status, JSON.stringify(add.body)).toBe(201);
    expect((await api().post(`/api/reports/${report._id}/comments`).set(outsider.auth).send({ body: 'Hello there' })).status).toBe(404);

    const list = await api().get(`/api/reports/${report._id}/comments`).set(owner.auth);
    expect(list.body.items).toHaveLength(1);
  });

  it('residents list includes everyone who joined', async () => {
    const members = await residentsOf(owner);
    expect(members.map((m) => m.role).sort()).toEqual(['owner', 'resident', 'resident']);
  });
});
