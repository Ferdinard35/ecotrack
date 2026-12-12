// shared schema options, spread into each schema
export const BASE_OPTIONS = {
  timestamps: true,
  // no __v
  versionKey: false,
  // throw on unknown fields
  strict: 'throw',
} as const;
