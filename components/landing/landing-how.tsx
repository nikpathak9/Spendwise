import { ChartNoAxesCombined, MailPlus, UserRound } from "lucide-react";

export default function LandingHow() {
  return (
    <section
      className="landing-how"
      id="how-it-works"
      aria-labelledby="how-title"
      data-reveal
    >
      <div className="landing-section-heading">
        <span className="landing-eyebrow">LESS GUESSWORK. MORE CLARITY.</span>
        <h2 id="how-title">A simple way to know your spending.</h2>
      </div>
      <ol className="landing-steps">
        <li>
          <div className="landing-step-top">
            <UserRound size={22} />
            <span>01</span>
          </div>
          <h3>Create your workspace</h3>
          <p>
            Continue with Google. Signing in does not give Spendwise access to
            your Gmail.
          </p>
        </li>
        <li>
          <div className="landing-step-top">
            <MailPlus size={22} />
            <span>02</span>
          </div>
          <h3>Bring in your payments</h3>
          <p>
            Connect the Gmail inboxes that receive your payment alerts. You can
            also import a CSV or add an expense yourself.
          </p>
        </li>
        <li>
          <div className="landing-step-top">
            <ChartNoAxesCombined size={22} />
            <span>03</span>
          </div>
          <h3>Get to know your month</h3>
          <p>
            Explore categories, merchants and accounts. Review anything
            uncertain and see the payments behind every total.
          </p>
        </li>
      </ol>
    </section>
  );
}
