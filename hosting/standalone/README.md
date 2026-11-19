# Bunyan independent hosting

This is Bunyan's production application. It runs independently on Next.js, Vercel and Neon PostgreSQL at https://bunyan-pi-gilt.vercel.app/. The original Sites address redirects to this application. The `hosting/vercel` gateway is retained for recovery history and is not the production root.

## Setup

Link the existing Bunyan Vercel project and verify its Neon `DATABASE_URL`. Set the six account configuration keys from the authenticated migration export as secret environment variables. Never commit that export, real credentials, or financial records.

Run `node initialize.mjs` with the destination environment to verify the isolated `bunyan` schema. This records migration checksums and refuses unexpected preexisting tables. Run `node tests/postgres-check.mjs` for disposable PostgreSQL checks and `pnpm build` to compile the application. Original documents are preserved in the private `attachment_objects` table and included in authenticated ZIP backups.

## Transfer and cutover

The initial transfer is complete. Production has no migration token; migration endpoints return 404. For a future authorized transfer to an empty destination, deploy a protected preview with this directory as its root and a random temporary `BUNYAN_MIGRATION_TOKEN`. Transfer original documents through `/api/migration/files` with size and SHA-256 verification, then POST the complete authenticated JSON export to `/api/migration/import`. The importer refuses populated destination tables, preserves IDs and amounts, verifies document presence, and checks counts and balance inside one transaction.

Do not switch production until the latest source snapshot, account logins, permissions, balances, planning records, and activity history have been verified. Pause source writes while taking the final snapshot and switching traffic. Remove the migration token immediately after transfer. Retain the original site and backup for recovery; never delete them as part of cutover.

The application does not depend on Sites identity headers. Users sign in with their named accounts; old browser sessions were not transferred. The complete original ledger and every original document were compared against the independent application's authenticated backup before cutover. Browser visual QA was not performed.

## Compatibility and validation

Run `pnpm test` under Node 24 for isolated PostgreSQL and API compatibility tests. Test data stays in an in-memory database; the suite never connects to the production database.

Existing unversioned password hashes remain verifiable. On successful sign-in, they are upgraded to versioned PBKDF2-HMAC-SHA256 with 600,000 iterations without changing the password or revoking existing sessions. Set the optional `PROJECT_ADMIN_DISPLAY_NAME` for the administrator's display name; the configured login name is the fallback. The obsolete shared-project `setup` and `unlock` actions return 410; normal named-account login and password changes remain available.

`GET /api/entries` keeps its array response and returns at most 200 records by default (maximum requested limit: 500). Follow `X-Next-Cursor` using the `cursor` query parameter. Updated dashboards use `loadEntries()` to retrieve all pages and retry if `X-Ledger-Version` changes, so project totals and exports retain the full data set.

Migration 0005 adds admission counters, credential-upgrade storage, ledger revision tracking, query indexes and transactional reference reservation. It does not rewrite financial amounts, names, IDs, or historical reference numbers. Do not roll back authentication code to a version that cannot read upgraded password hashes after users have signed in with the newer version.
