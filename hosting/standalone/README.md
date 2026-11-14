# Bunyan independent hosting

This is Bunyan's production application. It runs independently on Next.js, Vercel and Neon PostgreSQL at https://bunyan-pi-gilt.vercel.app/. The original Sites address redirects to this application. The `hosting/vercel` gateway is retained for recovery history and is not the production root.

## Setup

Link the existing Bunyan Vercel project and verify its Neon `DATABASE_URL`. Set the six account configuration keys from the authenticated migration export as secret environment variables. Never commit that export, real credentials, or financial records.

Run `node initialize.mjs` with the destination environment to verify the isolated `bunyan` schema. This records migration checksums and refuses unexpected preexisting tables. Run `node tests/postgres-check.mjs` for disposable PostgreSQL checks and `pnpm build` to compile the application. Original documents are preserved in the private `attachment_objects` table and included in authenticated ZIP backups.

## Transfer and cutover

The initial transfer is complete. Production has no migration token; migration endpoints return 404. For a future authorized transfer to an empty destination, deploy a protected preview with this directory as its root and a random temporary `BUNYAN_MIGRATION_TOKEN`. Transfer original documents through `/api/migration/files` with size and SHA-256 verification, then POST the complete authenticated JSON export to `/api/migration/import`. The importer refuses populated destination tables, preserves IDs and amounts, verifies document presence, and checks counts and balance inside one transaction.

Do not switch production until the latest source snapshot, account logins, permissions, balances, planning records, and activity history have been verified. Pause source writes while taking the final snapshot and switching traffic. Remove the migration token immediately after transfer. Retain the original site and backup for recovery; never delete them as part of cutover.

The application does not depend on Sites identity headers. Users sign in with their named accounts; old browser sessions were not transferred. The complete original ledger and every original document were compared against the independent application's authenticated backup before cutover. Browser visual QA was not performed.
