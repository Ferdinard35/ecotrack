import mongoose from 'mongoose';
import { Category, Comment, EmailCode, Membership, Report, Residence, StatusHistory, User, Vote } from '../models';
import { validators } from './validators';

const MODELS = [User, EmailCode, Category, Residence, Membership, Report, Vote, Comment, StatusHistory];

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
