import { describe, expect, it } from 'vitest';
import { Resident, Residence } from '../src/models';
import { api, createResidence, freshSpot, joinWithCode, signUp } from './helpers';

// ~0.001 degrees of latitude is about 111 m
const nudge = (spot: { lng: number; lat: number }, metres: number) => ({ lng: spot.lng, lat: spot.lat + metres / 111_000 });

describe('creating a residence', () => {
  it('makes the creator its owner', async () => {
    const owner = await signUp('Owner One');
    const res = await api().post('/api/residences').set(owner.auth).send({ name: 'Akuafo Hall', ...freshSpot(), radiusMeters: 300 });
    expect(res.status).toBe(201);
    expect(res.body.membership.role).toBe('owner');
    expect(res.body.membership.residence.inviteCode).toMatch(/^[A-Z0-9]+$/);

    const stored = await Residence.findById(res.body.membership.residence._id).lean();
    expect(stored?.owner?.toString()).toBe(owner.id);
  });

  it('refuses the same name written differently', async () => {
    const someone = await signUp();
    const res = await api().post('/api/residences').set(someone.auth).send({ name: 'akuafo-HALL', ...freshSpot(), radiusMeters: 300 });
    expect(res.status).toBe(409);
    expect(res.body.details.code).toBe('DUPLICATE_RESIDENCE');
  });

  it('refuses a second residence centred within 200 m', async () => {
    const a = await signUp();
    const { spot } = await createResidence(a, 'Volta Hall');
    const b = await signUp();
    const res = await api().post('/api/residences').set(b.auth).send({ name: 'Totally Different Place', ...nudge(spot, 100), radiusMeters: 300 });
    expect(res.status).toBe(409);
  });

  it('only allows a radius between 100 m and 2 km', async () => {
    const user = await signUp();
    for (const radiusMeters of [50, 5000]) {
      const res = await api().post('/api/residences').set(user.auth).send({ name: 'Radius Test', ...freshSpot(), radiusMeters });
      expect(res.status).toBe(400);
    }
  });

  it("doesn't let a member create a second one", async () => {
    const owner = await signUp();
    await createResidence(owner, 'Mensah Court');
    const res = await api().post('/api/residences').set(owner.auth).send({ name: 'Another Court', ...freshSpot(), radiusMeters: 300 });
    expect(res.status).toBe(409);
  });
});

describe('joining', () => {
  it('joins straight away with an invite code', async () => {
    const owner = await signUp();
    const { residence } = await createResidence(owner, 'Legon Hall');
    const preview = await api().get(`/api/residences/invite/${residence.inviteCode}`);
    expect(preview.status).toBe(200);
    expect(preview.body.residence.inviteCode).toBeUndefined();

    const resident = await signUp();
    const body = await joinWithCode(resident, residence.inviteCode);
    expect(body.membership.role).toBe('resident');
    expect(body.membership.residence.inviteCode).toBeUndefined();
  });

  it('a bad invite code is a 404', async () => {
    const user = await signUp();
    const res = await api().post('/api/residences/join').set(user.auth).send({ code: 'ZZZZZZZZ' });
    expect(res.status).toBe(404);
  });

  it('joins automatically from inside the radius', async () => {
    const owner = await signUp();
    const { residence, spot } = await createResidence(owner, 'Commonwealth Hall');
    const neighbour = await signUp();
    const res = await api().post(`/api/residences/${residence._id}/join`).set(neighbour.auth).send(nudge(spot, 50));
    expect(res.status).toBe(200);
    expect(res.body.membership?.role).toBe('resident');
  });

  it('asks the admins from outside the radius, and they approve it', async () => {
    const owner = await signUp();
    const { residence, spot } = await createResidence(owner, 'Sarbah Hall');
    const far = await signUp();
    const res = await api().post(`/api/residences/${residence._id}/join`).set(far.auth).send(nudge(spot, 5000));
    expect(res.status).toBe(200);
    expect(res.body.membership).toBeNull();
    expect(res.body.pendingRequest.residence._id).toBe(residence._id);

    const requests = await api().get('/api/residence/requests').set(owner.auth);
    expect(requests.body.items).toHaveLength(1);
    const approve = await api().post(`/api/residence/requests/${requests.body.items[0]._id}/approve`).set(owner.auth);
    expect(approve.status).toBe(204);

    const me = await api().get('/api/auth/me').set(far.auth);
    expect(me.body.membership.residence._id).toBe(residence._id);
  });

  it('a member of one residence cannot join another', async () => {
    const a = await signUp();
    const b = await signUp();
    const first = await createResidence(a, 'First Place');
    const second = await createResidence(b, 'Second Place');
    const res = await api().post('/api/residences/join').set(a.auth).send({ code: second.residence.inviteCode });
    expect(res.status).toBe(409);
    expect(first.residence._id).not.toBe(second.residence._id);
  });
});

describe('leaving and invites', () => {
  it('a resident can leave, the owner has to hand over first', async () => {
    const owner = await signUp();
    const { residence } = await createResidence(owner, 'Leaving Lodge');
    const resident = await signUp();
    await joinWithCode(resident, residence.inviteCode);

    const ownerLeaves = await api().post('/api/residence/leave').set(owner.auth);
    expect(ownerLeaves.status).toBe(409);
    expect(ownerLeaves.body.details.code).toBe('TRANSFER_FIRST');
    const left = await api().post('/api/residence/leave').set(resident.auth);
    expect(left.status).toBe(200);
    expect(left.body.membership).toBeNull();
    expect(await Resident.countDocuments({ residence: residence._id, role: 'owner', status: 'active' })).toBe(1);
  });

  it('an owner living alone can close the residence, and only then', async () => {
    const owner = await signUp();
    const { residence } = await createResidence(owner, 'Lonely Lodge');

    const leave = await api().post('/api/residence/leave').set(owner.auth);
    expect(leave.status).toBe(409);
    expect(leave.body.details.code).toBe('ONLY_RESIDENT');

    expect((await api().post('/api/residence/close').set(owner.auth).send({ confirmName: 'wrong name' })).status).toBe(400);
    const closed = await api().post('/api/residence/close').set(owner.auth).send({ confirmName: 'lonely lodge' });
    expect(closed.status).toBe(200);
    expect(closed.body.membership).toBeNull();
    expect(await Residence.exists({ _id: residence._id })).toBeNull();
    expect(await Resident.countDocuments({ residence: residence._id })).toBe(0);
  });

  it("can't close a residence other people live in", async () => {
    const owner = await signUp();
    const { residence } = await createResidence(owner, 'Busy Lodge');
    const resident = await signUp();
    await joinWithCode(resident, residence.inviteCode);
    const res = await api().post('/api/residence/close').set(owner.auth).send({ confirmName: 'Busy Lodge' });
    expect(res.status).toBe(409);
    expect(await Residence.exists({ _id: residence._id })).not.toBeNull();
    expect((await api().post('/api/residence/close').set(resident.auth).send({ confirmName: 'Busy Lodge' })).status).toBe(403);
  });

  it('a new invite code retires the old one', async () => {
    const owner = await signUp();
    const { residence } = await createResidence(owner, 'Invite Villa');
    expect((await api().post('/api/residence/invite').set(owner.auth)).status).toBe(200);

    const me = await api().get('/api/auth/me').set(owner.auth);
    expect(me.body.membership.residence.inviteCode).not.toBe(residence.inviteCode);
    expect((await api().get(`/api/residences/invite/${residence.inviteCode}`)).status).toBe(404);
  });
});
