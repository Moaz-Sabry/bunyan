# Bunyan independent hosting

This Next.js application uses Neon PostgreSQL instead of Cloudflare D1. It is prepared for migration; production still uses `hosting/vercel` until the current authenticated export has been imported and checked.

## Setup

Link the existing Bunyan Vercel project and verify its Neon `DATABASE_URL`. Set the six account configuration keys from the authenticated migration export as secret environment variables. Never commit that export, real credentials, or financial records.

Run `node initialize.mjs` with the destination environment to create the isolated `bunyan` schema. This records migration checksums and refuses unexpected preexisting tables. Run `node tests/postgres-check.mjs` for disposable PostgreSQL checks and `pnpm build` to compile the application.

## Transfer and cutover

Deploy a protected preview with this directory as its root. Set a random, temporary `BUNYAN_MIGRATION_TOKEN` secret. POST the complete authenticated JSON export to `/api/migration/import` with its bearer token. The importer refuses populated destination tables, preserves IDs and amounts, and checks counts and balance inside one transaction. Existing attached files require a separate file transfer and cause the import to stop.

Do not switch production until the latest source snapshot, account logins, permissions, balances, planning records, and activity history have been verified. Pause source writes while taking the final snapshot and switching traffic. Remove the migration token immediately after transfer. Retain the original site and backup for recovery; never delete them as part of cutover.

The current preview does not depend on Sites identity headers. Users sign in with their existing named accounts; old browser sessions are intentionally not transferred.
