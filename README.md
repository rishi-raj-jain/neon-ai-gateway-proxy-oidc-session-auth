# Call Neon AI Gateway with OIDC and session tokens instead of stored keys

![](https://neon.com/api/og?title=Q2FsbCBOZW9uIEFJIEdhdGV3YXkgd2l0aCBPSURDIGFuZCBzZXNzaW9uIHRva2VucyBpbnN0ZWFkIG9mIHN0b3JlZCBrZXlz)

<p>
  An AI Gateway proxy on Neon Functions that accepts Managed Better Auth session JWTs and Vercel OIDC tokens as API keys, so browsers and Vercel deployments call Neon AI Gateway without a stored credential. The Vercel workloads it trusts are rows in a Postgres table.
</p>

Guide &rarr; https://neon.com/guides/ai-gateway-proxy-oidc-session-auth

## Get started

You need a Neon account with AI Gateway credits, the Neon CLI (`npm i -g neon@latest`), and Node.js 24.

```bash
git clone https://github.com/rishi-raj-jain/neon-ai-gateway-proxy-oidc-session-auth
cd neon-ai-gateway-proxy-oidc-session-auth
npm install
cp .env.example .env.local
neon link
neon psql -- -f schema.sql
neon psql -- -f schema-token-auth.sql
neon deploy
```

`neon deploy` turns on Managed Better Auth for the branch, deploys the proxy, and prints its function URL. Create a proxy key for local tools with `node --env-file=.env.local scripts/keys.ts create --name laptop`, which prints the key once.

The guide covers signing in for a session JWT, trusting a Vercel project, the browser page, the Vercel Function routes, Claude Code, the exchange route, and testing on a preview branch.

## What's in the repo

- `src/policies/token-auth.ts`: the `sessionJwt` and `trustedOidc` resolvers, the CORS middleware, and the `whoami` and `exchange` routes
- `src/`, `scripts/`, `schema.sql`: the base proxy from [the base guide](https://neon.com/guides/ai-gateway-proxy-neon-functions)
- `schema-token-auth.sql`: the `trusted_issuers` table
- `examples/node/`: OpenAI, Anthropic, Google Gen AI, and AI SDK scripts that send a session JWT
- `examples/browser/`: a Vite page that signs in and streams a reply through the proxy
- `examples/vercel/`: Vercel Function routes that send the deployment's OIDC token, and the SQL that trusts a Vercel project

## License

MIT
