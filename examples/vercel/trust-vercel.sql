-- Trusts one Vercel project's tokens that are issued for the proxy URL, in the
-- environments you list. Run it from the repo root with neon psql and -v values:
-- name, team_slug, team_id, project_id, proxy_url, environments (a JSON array), team.
INSERT INTO trusted_issuers (name, issuer, jwks_url, audience, claims, team)
VALUES (
  :'name',
  'https://oidc.vercel.com/' || :'team_slug',
  'https://oidc.vercel.com/' || :'team_slug' || '/.well-known/jwks',
  :'proxy_url',
  jsonb_build_object(
    'owner_id', jsonb_build_array(:'team_id'),
    'project_id', jsonb_build_array(:'project_id'),
    'environment', :'environments'::jsonb
  ),
  :'team'
);
