Migration notes
----------------

The file `001_app_tracking.sql` contains dynamic `PREPARE` / `EXECUTE` blocks which are not compatible with all MySQL server versions and caused the automated runner to skip statements.

To ensure reliable, idempotent migrations across environments, a JavaScript migration was added and executed: `scripts/migrate-001-app-tracking.js`.

Recommended actions:
- Keep the JS migration as the canonical migration for adding ATS-related columns and tables.
- Optionally remove or rename `001_app_tracking.sql` to avoid confusion (e.g. `001_app_tracking.sql.disabled`).

If you prefer the SQL-only approach, convert the dynamic PREPARE/EXECUTE blocks into explicit `ALTER TABLE ADD COLUMN IF NOT EXISTS` statements (if your MySQL version supports it) or perform the information_schema checks from the migration runner.
