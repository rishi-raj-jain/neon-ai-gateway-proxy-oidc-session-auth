import type { MiddlewareHandler } from 'hono';
import { cors } from './policies/token-auth';

// Hono middleware mounted before authentication and routing, for example CORS.
export const middleware: MiddlewareHandler[] = [cors];
