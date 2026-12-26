import { getVercelOidcToken } from '@vercel/oidc';

const token = await getVercelOidcToken({ audience: process.env.AI_PROXY_URL });
const res = await fetch(`${process.env.AI_PROXY_URL}/_proxy/token-auth/whoami`, {
  headers: { Authorization: `Bearer ${token}` },
});
console.log(res.status, await res.text());
