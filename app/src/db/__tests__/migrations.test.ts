import { migrations } from "../migrations";

describe("database migrations", () => {
  it("has contiguous versions", () => {
    expect(migrations.map((migration) => migration.id)).toEqual(
      Array.from({ length: migrations.length }, (_, index) => index + 1),
    );
    expect(migrations[migrations.length - 1].id).toBe(12);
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
});
