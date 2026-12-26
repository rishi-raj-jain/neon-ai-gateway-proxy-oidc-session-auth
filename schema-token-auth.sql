CREATE TABLE IF NOT EXISTS trusted_issuers (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL,
  issuer     text NOT NULL,
  jwks_url   text NOT NULL,
  audience   text NOT NULL,
  claims     jsonb NOT NULL CHECK (jsonb_typeof(claims) = 'object' AND claims <> '{}'),
  team       text,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
