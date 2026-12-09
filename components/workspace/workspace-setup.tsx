"use client";
import { ArrowRight, Mail } from "lucide-react";
export default function WorkspaceSetup({
  onConnect,
  onImport,
  onAdd,
  busy,
  connected,
}: {
  onConnect: () => void;
  onImport: () => void;
  onAdd: () => void;
  busy: boolean;
  connected: boolean;
}) {
  return (
    <section className="workspace-setup panel">
      <span className="setup-icon">
        <Mail size={24} />
      </span>
      <div>
        <h2>Start with your first payment</h2>
        <p>
          {connected
            ? "Your inbox is connected. Open your inbox settings to sync payment alerts."
            : "Connect Gmail to import payment alerts."}{" "}
          You can also upload a CSV or add expenses yourself. No budget
          required.
        </p>
        <div className="setup-actions">
          <button
            className="button primary"
            onClick={onConnect}
            disabled={busy}
          >
            {connected ? "Open inboxes" : "Connect Gmail"}{" "}
            <ArrowRight size={16} />
          </button>
          <button
            className="button secondary"
            onClick={onImport}
            disabled={busy}
          >
            Import CSV
          </button>
          <button className="text-button" onClick={onAdd} disabled={busy}>
            Add manually
          </button>
        </div>
      </div>
    </section>
  );
}
