import { beforeAll, describe, expect, it } from 'vitest';
import { Resident, Residence } from '../src/models';
import { api, createResidence, fileReport, joinWithCode, residentsOf, signUp, type TestUser } from './helpers';

let owner: TestUser;
let admin: TestUser;
let resident: TestUser;
let residenceId: string;

const membershipOf = async (user: TestUser) => (await residentsOf(owner)).find((m) => m.user._id === user.id)!._id;

beforeAll(async () => {
  owner = await signUp('The Owner');
  admin = await signUp('The Admin');
  resident = await signUp('The Resident');
  const { residence } = await createResidence(owner, 'Roles Residence');
  residenceId = residence._id;
  await joinWithCode(admin, residence.inviteCode);
  await joinWithCode(resident, residence.inviteCode);
  const res = await api().patch(`/api/residence/residents/${await membershipOf(admin)}/role`).set(owner.auth).send({ role: 'admin' });
  expect(res.status).toBe(204);
});

describe('residence roles', () => {
  it('residents cannot see the member list or change a report status', async () => {
    expect((await api().get('/api/residence/residents').set(resident.auth)).status).toBe(403);
    const report = await fileReport(resident);
    const res = await api().patch(`/api/reports/${report._id}/status`).set(resident.auth).send({ status: 'verified' });
    expect(res.status).toBe(403);
  });

  it('admins manage reports and members but not roles', async () => {
    const report = await fileReport(resident, 'Blocked drain near block C');
    const res = await api().patch(`/api/reports/${report._id}/status`).set(admin.auth).send({ status: 'verified' });
    expect(res.status).toBe(200);

    expect((await api().get('/api/residence/residents').set(admin.auth)).status).toBe(200);
    const promote = await api().patch(`/api/residence/residents/${await membershipOf(resident)}/role`).set(admin.auth).send({ role: 'admin' });
    expect(promote.status).toBe(403);
  });

  it("nobody can remove the owner, and admins can't remove other admins", async () => {
    const ownerMembership = await membershipOf(owner);
    expect((await api().delete(`/api/residence/residents/${ownerMembership}`).set(admin.auth)).status).toBe(403);

    const other = await signUp('Second Admin');
    const code = (await api().get('/api/auth/me').set(owner.auth)).body.membership.residence.inviteCode;
    await joinWithCode(other, code);
    const otherId = await membershipOf(other);
    await api().patch(`/api/residence/residents/${otherId}/role`).set(owner.auth).send({ role: 'admin' });
    expect((await api().delete(`/api/residence/residents/${otherId}`).set(admin.auth)).status).toBe(403);
    expect((await api().delete(`/api/residence/residents/${otherId}`).set(owner.auth)).status).toBe(204);
  });

  it('the owner role cannot be changed with the role endpoint', async () => {
    const res = await api().patch(`/api/residence/residents/${await membershipOf(owner)}/role`).set(owner.auth).send({ role: 'resident' });
    expect(res.status).toBe(409);
  });

  it('a removed member loses access straight away', async () => {
    const leaver = await signUp('Short Stay');
    const code = (await api().get('/api/auth/me').set(owner.auth)).body.membership.residence.inviteCode;
    await joinWithCode(leaver, code);
    expect((await api().get('/api/reports').set(leaver.auth)).status).toBe(200);

    await api().delete(`/api/residence/residents/${await membershipOf(leaver)}`).set(admin.auth);
    const after = await api().get('/api/reports').set(leaver.auth);
    expect(after.status).toBe(403);
    expect(after.body.details.code).toBe('NO_RESIDENCE');
  });

  it('transferring ownership keeps exactly one owner', async () => {
    const res = await api().post('/api/residence/transfer').set(owner.auth).send({ membershipId: await membershipOf(admin) });
    expect(res.status).toBe(204);

    const owners = await Resident.find({ residence: residenceId, role: 'owner', status: 'active' }).lean();
    expect(owners).toHaveLength(1);
    expect(owners[0].user.toString()).toBe(admin.id);
    const stored = await Residence.findById(residenceId).lean();
    expect(stored?.owner?.toString()).toBe(admin.id);

    const me = await api().get('/api/auth/me').set(owner.auth);
    expect(me.body.membership.role).toBe('admin');
  });
});
