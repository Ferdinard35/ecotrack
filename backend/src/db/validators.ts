// $jsonSchema rules, so the database itself rejects bad documents
// (even ones written outside the API). keep in sync with src/models.

import {
  CATEGORY_STATUSES,
  LIMITS,
  RESIDENT_STATUSES,
  REPORT_STATUSES,
  RESIDENCE_LIMITS,
  RESIDENCE_ROLES,
  SYSTEM_ROLES,
} from '../constants';

const objectId = { bsonType: 'objectId' };
const date = { bsonType: 'date' };
const count = { bsonType: ['int', 'long', 'double'], minimum: 0 };
const text = (min: number, max: number) => ({ bsonType: 'string', minLength: min, maxLength: max });
const timestamps = { createdAt: date, updatedAt: date };

export const validators: Record<string, object> = {
  // one live sign-up code per user, only ever a hash of it
  emailcodes: {
    bsonType: 'object',
    required: ['user', 'codeHash', 'expiresAt', 'attempts', 'sentAt'],
    properties: {
      user: objectId,
      codeHash: { bsonType: 'string', pattern: '^[a-f0-9]{64}$' },
      expiresAt: date,
      attempts: count,
      sentAt: date,
      ...timestamps,
    },
  },

  users: {
    bsonType: 'object',
    required: ['name', 'email', 'password', 'systemRole'],
    properties: {
      name: text(2, LIMITS.nameMax),
      email: { bsonType: 'string', pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' },
      // has to be a bcrypt hash
      password: { bsonType: 'string', pattern: '^\\$2[aby]\\$' },
      systemRole: { enum: [...SYSTEM_ROLES] },
      emailVerified: { bsonType: 'bool' },
      suspendedAt: { bsonType: ['date', 'null'] },
      tokenVersion: count,
      ...timestamps,
    },
  },

  residences: {
    bsonType: 'object',
    required: ['name', 'nameKey', 'slug', 'location', 'radiusMeters', 'inviteCode', 'verified', 'createdBy', 'owner'],
    properties: {
      name: text(RESIDENCE_LIMITS.nameMin, RESIDENCE_LIMITS.nameMax),
      nameKey: { bsonType: 'string', pattern: '^[a-z0-9]+$' },
      slug: { bsonType: 'string', pattern: '^[a-z0-9-]+$' },
      description: text(0, RESIDENCE_LIMITS.descriptionMax),
      location: {
        bsonType: 'object',
        required: ['type', 'coordinates'],
        properties: {
          type: { enum: ['Point'] },
          coordinates: { bsonType: 'array', minItems: 2, maxItems: 2, items: { bsonType: ['double', 'int', 'long'] } },
        },
      },
      radiusMeters: { bsonType: ['int', 'long', 'double'], minimum: RESIDENCE_LIMITS.radiusMin, maximum: RESIDENCE_LIMITS.radiusMax },
      inviteCode: { bsonType: 'string', pattern: '^[A-Z0-9]+$' },
      verified: { bsonType: 'bool' },
      createdBy: objectId,
      owner: objectId,
      ...timestamps,
    },
  },

  residents: {
    bsonType: 'object',
    required: ['user', 'residence', 'role', 'status'],
    properties: {
      user: objectId,
      residence: objectId,
      role: { enum: [...RESIDENCE_ROLES] },
      status: { enum: [...RESIDENT_STATUSES] },
      joinedAt: { bsonType: ['date', 'null'] },
      ...timestamps,
    },
  },

  categories: {
    bsonType: 'object',
    required: ['name', 'slug', 'isActive', 'status'],
    properties: {
      name: text(2, 60),
      slug: { bsonType: 'string', pattern: '^[a-z0-9-]+$' },
      description: text(0, 300),
      icon: { bsonType: 'string', pattern: '^[a-z0-9-]+$', maxLength: 40 },
      isActive: { bsonType: 'bool' },
      residence: { bsonType: ['objectId', 'null'] },
      status: { enum: [...CATEGORY_STATUSES] },
      createdBy: { bsonType: ['objectId', 'null'] },
      ...timestamps,
    },
  },

  reports: {
    bsonType: 'object',
    required: ['residence', 'title', 'description', 'category', 'location', 'status', 'reporter', 'upvoteCount', 'commentCount'],
    properties: {
      residence: objectId,
      title: text(5, LIMITS.titleMax),
      description: text(10, LIMITS.descriptionMax),
      category: objectId,
      location: text(2, LIMITS.locationMax),
      photo: {
        bsonType: ['object', 'null'],
        required: ['url', 'publicId'],
        properties: { url: { bsonType: 'string', pattern: '^https://' }, publicId: { bsonType: 'string' } },
      },
      status: { enum: [...REPORT_STATUSES] },
      reporter: objectId,
      upvoteCount: count,
      commentCount: count,
      ...timestamps,
    },
  },

  votes: {
    bsonType: 'object',
    required: ['residence', 'user', 'report'],
    properties: { residence: objectId, user: objectId, report: objectId, ...timestamps },
  },

  comments: {
    bsonType: 'object',
    required: ['residence', 'report', 'author', 'body'],
    properties: { residence: objectId, report: objectId, author: objectId, body: text(1, LIMITS.commentMax), ...timestamps },
  },

  statushistories: {
    bsonType: 'object',
    required: ['residence', 'report', 'toStatus', 'changedBy'],
    properties: {
      residence: objectId,
      report: objectId,
      fromStatus: { enum: [...REPORT_STATUSES, null] },
      toStatus: { enum: [...REPORT_STATUSES] },
      note: text(0, LIMITS.noteMax),
      changedBy: objectId,
      ...timestamps,
    },
  },
};
