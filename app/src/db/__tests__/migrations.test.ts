import { migrations } from "../migrations";

describe("database migrations", () => {
  it("has contiguous versions", () => {
    expect(migrations.map((migration) => migration.id)).toEqual(
      Array.from({ length: migrations.length }, (_, index) => index + 1),
    );
    expect(migrations[migrations.length - 1].id).toBe(10);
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
      expect(sql).toMatch(new RegExp(`CREATE TABLE ${table}\\b`));
    }
  });
});
