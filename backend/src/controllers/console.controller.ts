import type { Request, Response } from 'express';
import { z } from 'zod';
import * as accounts from '../services/accounts.service';
import * as consoleService from '../services/console.service';
import { categoryUsage } from '../services/stats.service';
import { assertObjectId, paginationSchema, parse } from '../utils/validate';

const listSchema = paginationSchema.extend({
  verified: z.enum(['true', 'false']).optional(),
  q: z.string().trim().max(60).optional(),
});

const residenceId = (req: Request) => assertObjectId(req.params.id, 'residence id');

export async function listResidences(req: Request, res: Response) {
  const { verified, ...rest } = parse(listSchema, req.query);
  res.json(await consoleService.listResidences({ ...rest, verified: verified === undefined ? undefined : verified === 'true' }));
}

export async function getResidence(req: Request, res: Response) {
  res.json(await consoleService.getResidence(residenceId(req)));
}

export async function duplicates(_req: Request, res: Response) {
  res.json({ items: await consoleService.duplicatePairs() });
}

export async function setVerified(req: Request, res: Response) {
  const { verified } = parse(z.object({ verified: z.boolean() }), req.body);
  res.json(await consoleService.setVerified(residenceId(req), verified));
}

export async function deleteResidence(req: Request, res: Response) {
  // they have to type the name, so nobody deletes one by accident
  const { confirmName } = parse(z.object({ confirmName: z.string().trim().min(1) }), req.body ?? {});
  await consoleService.deleteResidence(residenceId(req), confirmName);
  res.status(204).end();
}

const membershipId = (req: Request) => assertObjectId(req.params.membershipId, 'membership id');

export async function residents(req: Request, res: Response) {
  res.json(await consoleService.residents(residenceId(req)));
}

export async function setResidentRole(req: Request, res: Response) {
  const { role } = parse(z.object({ role: z.enum(['owner', 'admin', 'resident']) }), req.body);
  await consoleService.setResidentRole(residenceId(req), membershipId(req), role);
  res.json({ ok: true });
}

export async function removeResident(req: Request, res: Response) {
  await consoleService.removeResident(residenceId(req), membershipId(req));
  res.status(204).end();
}

export async function approveRequest(req: Request, res: Response) {
  await consoleService.approveRequest(residenceId(req), membershipId(req));
  res.json({ ok: true });
}

export async function rejectRequest(req: Request, res: Response) {
  await consoleService.rejectRequest(residenceId(req), membershipId(req));
  res.status(204).end();
}

export async function categoryStats(_req: Request, res: Response) {
  res.json(await categoryUsage());
}

// accounts

const accountsSchema = paginationSchema.extend({
  q: z.string().trim().max(80).optional(),
  filter: z.enum(['all', 'active', 'suspended', 'unconfirmed']).default('all'),
});
const accountId = (req: Request) => assertObjectId(req.params.userId, 'account id');

export async function listAccounts(req: Request, res: Response) {
  res.json(await accounts.listAccounts(parse(accountsSchema, req.query)));
}

export async function confirmEmail(req: Request, res: Response) {
  res.json(await accounts.confirmEmail(accountId(req)));
}

export async function setSuspended(req: Request, res: Response) {
  const { suspended } = parse(z.object({ suspended: z.boolean() }), req.body);
  res.json(await accounts.setSuspended(accountId(req), suspended));
}

export async function deleteAccount(req: Request, res: Response) {
  // they have to type the email, so nobody deletes the wrong person
  const { confirmEmail } = parse(z.object({ confirmEmail: z.string().trim().min(1) }), req.body ?? {});
  res.json(await accounts.deleteAccount(accountId(req), confirmEmail));
}
