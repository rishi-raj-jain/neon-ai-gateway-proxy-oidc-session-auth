-- Replaces the environments a trusted Vercel row accepts. -v values: name, environments.
UPDATE trusted_issuers
   SET claims = jsonb_set(claims, '{environment}', :'environments'::jsonb)
 WHERE name = :'name';
