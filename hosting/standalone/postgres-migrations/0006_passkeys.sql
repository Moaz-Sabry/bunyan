CREATE TABLE IF NOT EXISTS bunyan.passkeys (
 id text PRIMARY KEY, user_id text NOT NULL, public_key text NOT NULL,
 counter bigint NOT NULL, credential_version text NOT NULL, created_at text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS passkeys_user_id_idx ON bunyan.passkeys(user_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS bunyan.passkey_challenges (
 id text PRIMARY KEY, challenge text NOT NULL, purpose text NOT NULL,
 user_id text, credential_version text, expires bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS passkey_challenges_expires_idx ON bunyan.passkey_challenges(expires);
--> statement-breakpoint
