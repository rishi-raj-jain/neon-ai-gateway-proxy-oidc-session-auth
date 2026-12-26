import { proxyKeys } from './proxy-keys';
import { sessionJwt, trustedOidc } from './policies/token-auth';
import type { Resolver } from './types';

// Tried in order. Add a resolver here to accept another kind of credential.
export const resolvers: Resolver[] = [sessionJwt, trustedOidc, proxyKeys];
