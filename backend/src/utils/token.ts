import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

// just the user id and version, roles are looked up per request
export interface TokenPayload {
  sub: string;
  // matches User.tokenVersion
  ver: number;
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    algorithm: 'HS256',
  });
}

export function verifyToken(token: string): TokenPayload {
  // pin HS256
  return jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as TokenPayload;
}
