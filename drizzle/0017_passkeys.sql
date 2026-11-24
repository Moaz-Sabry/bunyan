CREATE TABLE IF NOT EXISTS passkeys (
 id text PRIMARY KEY, user_id text NOT NULL, public_key text NOT NULL,
 counter integer NOT NULL, credential_version text NOT NULL, created_at text NOT NULL
);
CREATE INDEX IF NOT EXISTS passkeys_user_id_idx ON passkeys(user_id);
CREATE TABLE IF NOT EXISTS passkey_challenges (
 id text PRIMARY KEY, challenge text NOT NULL, purpose text NOT NULL,
 user_id text, credential_version text, expires integer NOT NULL
);
CREATE INDEX IF NOT EXISTS passkey_challenges_expires_idx ON passkey_challenges(expires);
