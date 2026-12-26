import { randomBytes } from 'node:crypto';
import type { Context } from 'hono';
import { cors as honoCors } from 'hono/cors';
import { createRemoteJWKSet, decodeJwt, errors, jwtVerify, type JWTPayload } from 'jose';
import { AuthError, authenticate } from '../caller';
import { pool } from '../db';
import { errorResponse } from '../errors';
import { hashKey } from '../proxy-keys';
import type { Caller, Policy, Resolver } from '../types';

// The unverified issuer of a JWT, used to pick its verifier. null for other tokens.
function issuerOf(token: string): string | null {
  if (token.split('.').length !== 3) return null;
  try {
    return decodeJwt(token).iss ?? null;
  } catch {
    return null;
  }
}

// One key set per JWKS URL for the isolate's lifetime. jose caches the keys and
// fetches them again when a token is signed with a key ID it hasn't seen.
const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

async function verify(
  token: string,
  jwksUrl: string,
  options: { issuer: string; audience?: string; algorithms: string[] }
): Promise<JWTPayload> {
  let keys = keySets.get(jwksUrl);
  if (!keys) keySets.set(jwksUrl, (keys = createRemoteJWKSet(new URL(jwksUrl))));
  try {
    return (await jwtVerify(token, keys, options)).payload;
  } catch (err) {
    if (err instanceof errors.JWTExpired)
      throw new AuthError(401, 'Token expired', 'token_expired');
    const reason = err instanceof errors.JOSEError ? err.code : 'ERR_JWT_INVALID';
    throw new AuthError(401, `Token rejected (${reason})`, 'invalid_token');
  }
}

// The exp claim of the token each caller came from. The exchange route reads it
// so that an exchanged key expires no later than its token.
const tokenExpiry = new WeakMap<Caller, number>();

function withTokenExpiry(claims: JWTPayload, caller: Caller): Caller {
  if (claims.exp !== undefined) tokenExpiry.set(caller, claims.exp);
  return caller;
}

// Managed Better Auth session JWTs. Neon injects both URLs when Auth is enabled on the branch.
const authOrigin = process.env.NEON_AUTH_BASE_URL
  ? new URL(process.env.NEON_AUTH_BASE_URL).origin
  : null;

export const sessionJwt: Resolver = {
  name: 'session-jwt',
  async resolve(token) {
    if (!authOrigin || issuerOf(token) !== authOrigin) return null;
    const claims = await verify(token, process.env.NEON_AUTH_JWKS_URL!, {
      issuer: authOrigin,
      audience: authOrigin,
      algorithms: ['EdDSA'],
    });
    // o is the session's active organization, or null when it has none.
    const org = claims.o as { id: string; slug: string; role: string } | null | undefined;
    return withTokenExpiry(claims, {
      keyId: `jwt:${claims.sub}`,
      name: String(claims.email ?? claims.sub),
      userId: claims.sub,
      team: org?.slug,
      source: 'jwt',
      meta: { email: claims.email, orgId: org?.id, orgRole: org?.role },
    });
  },
};

// Workload tokens from the issuers in trusted_issuers, such as Vercel deployments.
interface TrustRow {
  id: string;
  name: string;
  issuer: string;
  jwks_url: string;
  audience: string;
  claims: Record<string, string[]>;
  team: string | null;
}

// Rows are cached in the isolate for 30 seconds, so a change takes up to 30 seconds to apply.
let trust = { rows: [] as TrustRow[], until: 0 };

async function trustRows(): Promise<TrustRow[]> {
  if (trust.until > Date.now()) return trust.rows;
  const { rows } = await pool.query<TrustRow>(
    `SELECT id::text, name, issuer, jwks_url, audience, claims, team
       FROM trusted_issuers WHERE revoked_at IS NULL ORDER BY id`
  );
  trust = { rows, until: Date.now() + 30_000 };
  return rows;
}

export const trustedOidc: Resolver = {
  name: 'trusted-oidc',
  async resolve(token) {
    const iss = issuerOf(token);
    if (!iss) return null;
    const rows = (await trustRows()).filter((r) => r.issuer === iss);
    if (rows.length === 0)
      throw new AuthError(401, `Issuer ${iss} isn't trusted`, 'untrusted_issuer');

    const claims = await verify(token, rows[0].jwks_url, {
      issuer: iss,
      algorithms: ['RS256', 'ES256'],
    });
    const audiences = [claims.aud ?? []].flat();
    const forUs = rows.filter((r) => audiences.includes(r.audience));
    if (forUs.length === 0)
      throw new AuthError(401, `Token audience ${audiences} isn't accepted`, 'invalid_audience');

    // Each claim a row lists must be a string claim equal to one of the row's values.
    const row = forUs.find((r) =>
      Object.entries(r.claims).every(
        ([claim, allowed]) =>
          typeof claims[claim] === 'string' && [allowed].flat().includes(claims[claim])
      )
    );
    if (!row)
      throw new AuthError(403, `No trusted issuer allows ${claims.sub}`, 'workload_not_allowed');

    return withTokenExpiry(claims, {
      keyId: `oidc:${row.id}`,
      name: row.name,
      userId: typeof claims.user_id === 'string' ? claims.user_id : undefined,
      team: row.team ?? undefined,
      source: 'oidc',
      meta: {
        sub: claims.sub,
        ...Object.fromEntries(Object.keys(row.claims).map((k) => [k, claims[k]])),
      },
    });
  },
};

// Browser callers: answer preflight requests from the origins in CORS_ORIGINS.
export const cors = honoCors({
  origin: (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean),
  allowMethods: ['GET', 'POST'],
  exposeHeaders: ['x-proxy-request-id'],
  maxAge: 600,
});

// The caller for a /_proxy route, or a 401 or 403 response.
async function callerOf(c: Context): Promise<Caller | Response> {
  const target = { requestId: crypto.randomUUID(), req: { format: 'openai' as const } };
  try {
    const caller = await authenticate(c);
    return caller ?? errorResponse(target, 401, 'invalid_api_key', 'Missing or unknown credential');
  } catch (err) {
    if (err instanceof AuthError) return errorResponse(target, err.status, err.code, err.message);
    throw err;
  }
}

const MAX_EXCHANGE_SECONDS = 3600;

export const tokenAuth: Policy = {
  name: 'token-auth',
  routes(app) {
    // Returns the caller the proxy resolves for the credential you send.
    app.get('/_proxy/token-auth/whoami', async (c) => {
      const caller = await callerOf(c);
      return caller instanceof Response ? caller : c.json(caller);
    });

    // Swaps a session JWT or a workload token for a proxy key that expires.
    app.post('/_proxy/token-auth/exchange', async (c) => {
      const caller = await callerOf(c);
      if (caller instanceof Response) return caller;
      const target = { requestId: crypto.randomUUID(), req: { format: 'openai' as const } };
      if (caller.source === 'key') {
        return errorResponse(
          target,
          403,
          'exchange_not_allowed',
          'Only session and workload tokens can be exchanged'
        );
      }
      const body = await c.req.json().catch(() => null);
      const requested = Number(body?.expires_in);
      if (!(requested > 0)) {
        return errorResponse(
          target,
          400,
          'invalid_request',
          'Send a JSON body with expires_in in seconds'
        );
      }
      // The requested lifetime, from 60 seconds to MAX_EXCHANGE_SECONDS, cut short
      // when the token expires sooner.
      const now = Math.floor(Date.now() / 1000);
      const tokenLeft = (tokenExpiry.get(caller) ?? Infinity) - now;
      const seconds = Math.min(Math.max(requested, 60), MAX_EXCHANGE_SECONDS, tokenLeft);
      const id = randomBytes(4).toString('hex');
      const key = `npk_${id}_${randomBytes(24).toString('base64url')}`;
      await pool.query(
        `INSERT INTO proxy_keys (id, key_hash, name, user_id, team, meta, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, to_timestamp($7))`,
        [
          id,
          hashKey(key),
          caller.name,
          caller.userId ?? null,
          caller.team ?? null,
          { ...caller.meta, exchangedFrom: caller.keyId },
          now + seconds,
        ]
      );
      // The key is returned once. Only its hash is stored.
      return c.json({ access_token: key, token_type: 'Bearer', expires_in: seconds });
    });
  },
};
