import { beforeAll, describe, expect, it } from 'vitest';
import { Resident, Residence, User } from '../src/models';
import { ensureSuperuser, moveSuperuserTo } from '../src/services/auth.service';
import { api, createResidence, joinWithCode, platformAccount, signUp, type TestUser } from './helpers';

let platform: TestUser;

beforeAll(async () => {
  platform = await platformAccount();
});

const quietly = async <T>(work: () => Promise<T>) => {
  const log = console.log;
  console.log = () => {};
  try {
    return await work();
  } finally {
    console.log = log;
  }
};

describe('platform account', () => {
  it('is created from SEED_ADMIN_* and belongs to no residence', async () => {
    const me = await api().get('/api/auth/me').set(platform.auth);
    expect(me.body.user.systemRole).toBe('superuser');
    expect(me.body.membership).toBeNull();
  });

  it('cannot create or join a residence', async () => {
    const create = await api().post('/api/residences').set(platform.auth).send({ name: 'Platform Place', lng: 1, lat: 1, radiusMeters: 300 });
    expect(create.status).toBe(403);

    const { residence } = await createResidence(await signUp(), 'Join Attempt');
    expect((await api().post('/api/residences/join').set(platform.auth).send({ code: residence.inviteCode })).status).toBe(403);
    expect((await api().post(`/api/residences/${residence._id}/join`).set(platform.auth).send({})).status).toBe(403);
  });

  it('is the only one who can open the console', async () => {
    const user = await signUp();
    expect((await api().get('/api/console/residences').set(user.auth)).status).toBe(403);
    const list = await api().get('/api/console/residences').set(platform.auth);
    expect(list.status).toBe(200);
  });

  it('there is only ever one platform account', async () => {
    const other = await signUp();
    await User.updateOne({ _id: other.id }, { $set: { systemRole: 'superuser' } });
    await quietly(() => ensureSuperuser());
    expect(await User.countDocuments({ systemRole: 'superuser' })).toBe(1);
  });

  it('follows SEED_ADMIN_EMAIL when it changes instead of making a second account', async () => {
    const original = process.env.SEED_ADMIN_EMAIL!;
    expect(await quietly(() => moveSuperuserTo('new-platform@test.dev'))).toBe(true);
    expect((await User.findById(platform.id).lean())?.email).toBe('new-platform@test.dev');
    // an email somebody already uses is never taken over
    const taken = await signUp();
    expect(await quietly(() => moveSuperuserTo(taken.email))).toBe(false);
    await quietly(() => moveSuperuserTo(original));
    expect((await User.findById(platform.id).lean())?.email).toBe(original);
  });
});

describe('managing a residence from the console', () => {
  let owner: TestUser;
  let resident: TestUser;
  let residenceId: string;

  beforeAll(async () => {
    owner = await signUp('Console Owner');
    resident = await signUp('Console Resident');
    const { residence } = await createResidence(owner, 'Console Residence');
    residenceId = residence._id;
    await joinWithCode(resident, residence.inviteCode);
  });

  const memberId = async (user: TestUser) => {
    const res = await api().get(`/api/console/residences/${residenceId}/residents`).set(platform.auth);
    return res.body.residents.find((m: { user: { _id: string } }) => m.user._id === user.id)._id as string;
  };

  it('lists residents and pending requests', async () => {
    const res = await api().get(`/api/console/residences/${residenceId}/residents`).set(platform.auth);
    expect(res.status).toBe(200);
    expect(res.body.residents).toHaveLength(2);
    expect(res.body.requests).toEqual([]);
  });

  it("can't demote the owner without picking a new one", async () => {
    const res = await api().patch(`/api/console/residences/${residenceId}/residents/${await memberId(owner)}`).set(platform.auth).send({ role: 'resident' });
    expect(res.status).toBe(409);
  });

  it('making someone owner hands it over cleanly', async () => {
    const res = await api().patch(`/api/console/residences/${residenceId}/residents/${await memberId(resident)}`).set(platform.auth).send({ role: 'owner' });
    expect(res.status).toBe(200);
    const owners = await Resident.find({ residence: residenceId, role: 'owner', status: 'active' }).lean();
    expect(owners).toHaveLength(1);
    expect(owners[0].user.toString()).toBe(resident.id);
    expect((await Residence.findById(residenceId).lean())?.owner?.toString()).toBe(resident.id);
    expect((await Resident.findOne({ residence: residenceId, user: owner.id }).lean())?.role).toBe('admin');
  });

  it('deleting needs the exact name and removes everything', async () => {
    const wrong = await api().delete(`/api/console/residences/${residenceId}`).set(platform.auth).send({ confirmName: 'nope' });
    expect(wrong.status).toBe(400);
    const right = await api().delete(`/api/console/residences/${residenceId}`).set(platform.auth).send({ confirmName: 'console residence' });
    expect(right.status).toBe(204);
    expect(await Residence.exists({ _id: residenceId })).toBeNull();
    expect(await Resident.countDocuments({ residence: residenceId })).toBe(0);
  });
});
