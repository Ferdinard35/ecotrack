import type { Request, Response } from 'express';
import { z } from 'zod';
import { RESIDENCE_LIMITS } from '../constants';
import { currentMember, currentUser } from '../middleware/auth';
import { sessionFor } from '../services/auth.service';
import { deleteResidence } from '../services/console.service';
import * as residences from '../services/residence.service';
import { assertObjectId, parse } from '../utils/validate';

const lng = z.coerce.number().min(-180).max(180);
const lat = z.coerce.number().min(-90).max(90);
const name = z.string().trim().min(RESIDENCE_LIMITS.nameMin, `Use at least ${RESIDENCE_LIMITS.nameMin} characters`).max(RESIDENCE_LIMITS.nameMax);
const description = z.string().trim().max(RESIDENCE_LIMITS.descriptionMax);
const radius = z.coerce.number().int().min(RESIDENCE_LIMITS.radiusMin).max(RESIDENCE_LIMITS.radiusMax);
const inviteCode = z.string().trim().regex(/^[A-Za-z0-9]{4,16}$/, 'Invalid invite code');

const pointSchema = z.object({ lng, lat });
const createSchema = z.object({
  name,
  description: description.optional(),
  lng,
  lat,
  radiusMeters: radius.default(RESIDENCE_LIMITS.radiusDefault),
});
const duplicateSchema = z.object({ name, lng: lng.optional(), lat: lat.optional() });
const joinSchema = z.object({ lng: lng.optional(), lat: lat.optional() });
const updateSchema = z.object({ name: name.optional(), description: description.optional(), radiusMeters: radius.optional() });
const roleSchema = z.object({ role: z.enum(['admin', 'resident']) });
const transferSchema = z.object({ membershipId: z.string() });
const closeSchema = z.object({ confirmName: z.string().trim().min(1, 'Type the residence name to confirm') });

// finding and joining

export async function nearby(req: Request, res: Response) {
  // not stored anywhere
  res.json({ items: await residences.nearby(parse(pointSchema, req.query)) });
}

export async function search(req: Request, res: Response) {
  const { q } = parse(z.object({ q: z.string().trim().min(1).max(60) }), req.query);
  res.json({ items: await residences.search(q) });
}

export async function checkDuplicates(req: Request, res: Response) {
  const input = parse(duplicateSchema, req.body);
  const point = input.lng !== undefined && input.lat !== undefined ? { lng: input.lng, lat: input.lat } : undefined;
  res.json({ items: await residences.findDuplicates(input.name, point) });
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await residences.createResidence(parse(createSchema, req.body), currentUser(req)));
}

export async function previewInvite(req: Request, res: Response) {
  const code = parse(inviteCode, req.params.code);
  res.json({ residence: await residences.previewInvite(code) });
}

export async function joinWithInvite(req: Request, res: Response) {
  const { code } = parse(z.object({ code: inviteCode }), req.body);
  res.json(await residences.joinWithInvite(code, currentUser(req)));
}

export async function requestToJoin(req: Request, res: Response) {
  const id = assertObjectId(req.params.id, 'residence id');
  const { lng: x, lat: y } = parse(joinSchema, req.body ?? {});
  const point = x !== undefined && y !== undefined ? { lng: x, lat: y } : undefined;
  res.json(await residences.requestToJoin(id, point, currentUser(req)));
}

export async function cancelRequest(req: Request, res: Response) {
  res.json(await residences.cancelRequest(currentUser(req)));
}

// current residence

export async function getCurrent(req: Request, res: Response) {
  res.json(await residences.getCurrent(currentMember(req).membership));
}

export async function leave(req: Request, res: Response) {
  res.json(await residences.leave(currentUser(req)));
}

export async function updateCurrent(req: Request, res: Response) {
  res.json(await residences.updateCurrent(currentMember(req).membership, parse(updateSchema, req.body)));
}

export async function regenerateInvite(req: Request, res: Response) {
  res.json(await residences.regenerateInvite(currentMember(req).membership));
}

export async function listResidents(req: Request, res: Response) {
  res.json({ items: await residences.listResidents(currentMember(req).membership) });
}

export async function listRequests(req: Request, res: Response) {
  res.json({ items: await residences.listRequests(currentMember(req).membership) });
}

const membershipId = (req: Request) => assertObjectId(req.params.membershipId, 'membership id');

export async function approveRequest(req: Request, res: Response) {
  await residences.approveRequest(currentMember(req).membership, membershipId(req));
  res.status(204).end();
}

export async function rejectRequest(req: Request, res: Response) {
  await residences.rejectRequest(currentMember(req).membership, membershipId(req));
  res.status(204).end();
}

export async function setRole(req: Request, res: Response) {
  const { role } = parse(roleSchema, req.body);
  await residences.setRole(currentMember(req).membership, membershipId(req), role);
  res.status(204).end();
}

export async function removeResident(req: Request, res: Response) {
  await residences.removeResident(currentMember(req).membership, membershipId(req));
  res.status(204).end();
}

export async function transferOwnership(req: Request, res: Response) {
  const { membershipId: target } = parse(transferSchema, req.body);
  await residences.transferOwnership(currentMember(req).membership, assertObjectId(target, 'membership id'));
  res.status(204).end();
}

// owner living there alone: leave and delete the residence with everything in it
export async function closeResidence(req: Request, res: Response) {
  const user = currentMember(req);
  const { confirmName } = parse(closeSchema, req.body);
  await residences.assertCanClose(user.membership);
  await deleteResidence(user.membership.residenceId, confirmName);
  res.json(await sessionFor(user.id));
}
