import { getVercelOidcToken } from '@vercel/oidc';

// Returns the caller the proxy resolves for this deployment's token.
export async function GET() {
  const token = await getVercelOidcToken({ audience: process.env.AI_PROXY_URL });
  const res = await fetch(`${process.env.AI_PROXY_URL}/_proxy/token-auth/whoami`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return new Response(res.body, {
    status: res.status,
    headers: { 'content-type': 'application/json' },
  });
}
