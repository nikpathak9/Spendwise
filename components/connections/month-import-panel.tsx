"use client";
import { today } from "@/lib/domain";
import type { GmailConnection } from "@/types/workspace";

export default function MonthImportPanel({
  connection,
  initialMonth,
  busy,
  onImport,
}: {
  connection: GmailConnection;
  initialMonth: string;
  busy: boolean;
  onImport: (connection: GmailConnection, month: string) => void;
}) {
  return (
    <section
      className="month-import-panel"
      aria-label={`Import monthly payments for ${connection.email}`}
    >
      <h3>Recover a missing month</h3>
      <p>
        Check all payment alerts received in a month, including older payments
        missed by previous scans.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const month = String(
            new FormData(event.currentTarget).get("month") || "",
          );
          onImport(connection, month);
        }}
      >
        <label className="field">
          Month to import
          <input
            type="month"
            name="month"
            defaultValue={initialMonth}
            max={today().slice(0, 7)}
            min="1900-01"
            required
            disabled={busy}
          />
        </label>
        <button className="button secondary" disabled={busy}>
          Import month
        </button>
      </form>
    </section>
  );
}
