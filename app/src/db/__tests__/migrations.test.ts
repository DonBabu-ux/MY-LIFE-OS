import { migrations } from "../migrations";

describe("database migrations", () => {
  it("has contiguous versions", () => {
    expect(migrations.map((migration) => migration.id)).toEqual(
      Array.from({ length: migrations.length }, (_, index) => index + 1),
    );
    expect(migrations[migrations.length - 1].id).toBe(36);
  });

  it("creates the tables required by the offline-first modules", () => {
    const sql = migrations.map((migration) => migration.sql).join("\n");
    const requiredTables = [
      "transactions",
      "receipts",
      "shopping_lists",
      "notes",
      "diary_entries",
      "tasks",
      "app_usage",
      "activity_records",
      "contact_snapshots",
      "sync_records",
      "notification_schedules",
      "goals",
      "budgets",
      "budget_history",
      "investments",
      "investment_history",
      "recurring_income",
      "events",
      "standalone_reminders",
      "mpesa_accounts",
      "users",
      "subscription_state",
      "package_catalog",
      "trial_history",
      "ai_usage_ledger",
      "ai_usage_reservations",
      "notification_templates",
      "notification_history",
      "notification_preferences",
      "analytics_events",
      "analytics_sessions",
      "device_diagnostics",
      "user_engagement",
      "advertising_preferences",
      "campaign_interactions",
      "subscription_cache",
      "local_entitlements",
    ];
    for (const table of requiredTables) {
      expect(sql).toMatch(
        new RegExp(`CREATE TABLE (?:IF NOT EXISTS )?${table}\\b`),
      );
    }
  });

  it("never requires FTS5 for a core migration", () => {
    const executableSql = migrations
      .map((migration) => migration.sql)
      .join("\n")
      .replace(/^\s*--.*$/gm, "");
    expect(executableSql).not.toMatch(/fts5/i);
    expect(executableSql).toMatch(/CREATE INDEX IF NOT EXISTS idx_notes_updated/);
  });

  it("uses retry-safe table and index statements in the notes migration", () => {
    const notesMigration = migrations.find((migration) => migration.id === 5);
    expect(notesMigration?.sql).toMatch(/CREATE TABLE IF NOT EXISTS notes/);
    expect(notesMigration?.sql).toMatch(
      /CREATE TABLE IF NOT EXISTS diary_entries/,
    );
  });

  it("creates all AI metadata tables without destructive statements", () => {
    const aiMigration = migrations.find((migration) => migration.id === 11);
    const sql = aiMigration?.sql ?? "";
    const requiredTables = [
      "ai_models",
      "ai_jobs",
      "recordings",
      "recording_segments",
      "transcripts",
      "transcript_segments",
      "documents",
      "document_pages",
      "generated_pdfs",
      "ai_summaries",
      "study_materials",
      "flashcards",
      "model_preferences",
    ];
    for (const table of requiredTables) {
      expect(sql).toMatch(
        new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`),
      );
    }
    expect(sql).not.toMatch(/DROP|DELETE FROM|UPDATE .* SET/i);
  });

  it("creates additive budget tables without destructive statements", () => {
    const sql = migrations.find((migration) => migration.id === 13)?.sql ?? "";
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS budgets/);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS budget_history/);
    expect(sql).not.toMatch(/DROP|DELETE FROM|UPDATE .* SET/i);
  });

  it("creates additive investment tables without destructive statements", () => {
    const sql = migrations.find((migration) => migration.id === 14)?.sql ?? "";
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS investments/);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS investment_history/);
    expect(sql).not.toMatch(/DROP|DELETE FROM|UPDATE .* SET/i);
  });

  it("creates the recurring income schedule additively", () => {
    const sql = migrations.find((migration) => migration.id === 15)?.sql ?? "";
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS recurring_income/);
    expect(sql).not.toMatch(/DROP|DELETE FROM|UPDATE .* SET/i);
  });

  it("creates the events table additively", () => {
    const sql = migrations.find((migration) => migration.id === 16)?.sql ?? "";
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS events/);
    expect(sql).not.toMatch(/DROP|DELETE FROM|UPDATE .* SET/i);
  });

  it("creates the standalone reminders table additively", () => {
    const sql = migrations.find((migration) => migration.id === 17)?.sql ?? "";
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS standalone_reminders/);
    expect(sql).not.toMatch(/DROP|DELETE FROM|UPDATE .* SET/i);
  });

  it("creates the office ecosystem tables without destructive statements", () => {
    const officeMigration = migrations.find((migration) => migration.id === 12);
    const sql = officeMigration?.sql ?? "";
    const requiredTables = [
      "office_documents",
      "document_versions",
      "document_folders",
      "pdf_annotations",
      "pdf_signatures",
      "spreadsheets",
      "spreadsheet_sheets",
      "presentations",
      "presentation_slides",
      "ai_document_jobs",
      "ai_translation_jobs",
      "document_embeddings",
      "file_favourites",
      "file_metadata",
    ];
    for (const table of requiredTables) {
      expect(sql).toMatch(
        new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`),
      );
    }
    expect(sql).not.toMatch(/DROP|DELETE FROM|UPDATE .* SET/i);
    expect(sql).toMatch(/CHECK \(kind IN/);
  });

  it("creates hybrid model hub tables without destructive statements", () => {
    const sql = migrations.find((migration) => migration.id === 36)?.sql ?? "";
    const requiredTables = [
      "ai_model_catalog",
      "ai_model_downloads",
      "ai_task_runs",
      "ai_execution_events",
      "ai_cloud_providers",
      "ai_model_benchmarks",
    ];
    for (const table of requiredTables) {
      expect(sql).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`));
    }
    expect(sql).not.toMatch(/DROP|DELETE FROM|UPDATE .* SET/i);
  });
});
