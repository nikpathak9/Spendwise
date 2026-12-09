import { Eye, RefreshCw, ShieldCheck, Unplug } from "lucide-react";

export default function LandingAccess() {
  return (
    <section
      className="landing-access"
      id="gmail-access"
      aria-labelledby="access-title"
      data-reveal
    >
      <div className="landing-access-intro">
        <span className="landing-access-mark">
          <ShieldCheck size={29} />
        </span>
        <span className="landing-eyebrow">YOUR INBOX. YOUR CHOICE.</span>
        <h2 id="access-title">
          Clear about
          <br />
          Gmail access.
        </h2>
        <p>You choose which inboxes to connect, and when to disconnect them.</p>
      </div>
      <div className="landing-access-points">
        <article>
          <Eye size={20} />
          <div>
            <h3>Read-only access</h3>
            <p>
              Gmail permission covers your mailbox. Spendwise looks for
              supported payment alerts and cannot send, edit or delete emails.
            </p>
          </div>
        </article>
        <article>
          <RefreshCw size={20} />
          <div>
            <h3>Sync on your schedule</h3>
            <p>
              Sync manually, or allow one automatic check per day while
              Spendwise is open. Imports depend on the alerts your bank sends.
            </p>
          </div>
        </article>
        <article>
          <Unplug size={20} />
          <div>
            <h3>Disconnect when you choose</h3>
            <p>
              Disconnecting revokes Gmail access. Your imported payments remain
              saved in your workspace.
            </p>
          </div>
        </article>
      </div>
    </section>
  );
}
