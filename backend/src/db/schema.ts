import mongoose from 'mongoose';
import { Category, Comment, EmailCode, Resident, Report, Residence, StatusHistory, User, Vote } from '../models';
import { validators } from './validators';

const MODELS = [User, EmailCode, Category, Residence, Resident, Report, Vote, Comment, StatusHistory];

// collections that were renamed, old name -> new name. data and indexes move with them
const RENAMED: Record<string, string> = { memberships: 'residents' };

export async function renameCollections(log = console.log) {
  const db = mongoose.connection.db!;
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  for (const [from, to] of Object.entries(RENAMED)) {
    if (!existing.has(from)) continue;
    if (existing.has(to)) {
      // both exist: keep the new one, only if the old one is empty is it safe to drop
      if ((await db.collection(from).estimatedDocumentCount()) === 0) await db.collection(from).drop();
      else throw new Error(`Both "${from}" and "${to}" have data. Merge them by hand before migrating.`);
      continue;
    }
    await db.renameCollection(from, to);
    log(`Renamed    ${from} -> ${to}`);
  }
}

// create the collection if needed and apply its validator
export async function applyValidators(log = console.log) {
  const db = mongoose.connection.db!;
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));

  for (const [name, schema] of Object.entries(validators)) {
    const options = { validator: { $jsonSchema: schema }, validationLevel: 'strict', validationAction: 'error' } as const;
    if (!existing.has(name)) {
      try {
        await db.createCollection(name, options);
        log(`Validator  ${name} (new collection)`);
        continue;
      } catch (err) {
        // someone else created it first, just update it
        if ((err as { code?: number }).code !== 48) throw err;
      }
    }
    await db.command({ collMod: name, ...options });
    log(`Validator  ${name}`);
  }
}

// add missing indexes, drop old ones
export async function syncIndexes(log = console.log) {
  for (const model of MODELS) {
    const dropped = await model.syncIndexes();
    const names = (await model.listIndexes()).map((i) => i.name).join(', ');
    log(`Indexes    ${model.collection.name}: ${names}${dropped.length ? ` (dropped ${dropped.join(', ')})` : ''}`);
  }
}

// scripts call this before connecting
export function disableAutoSchema() {
  mongoose.set('autoCreate', false);
  mongoose.set('autoIndex', false);
}
