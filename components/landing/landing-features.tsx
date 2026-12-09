import { CreditCard, PieChart, SlidersHorizontal } from "lucide-react";

export default function LandingFeatures() {
  return (
    <section
      className="landing-features"
      aria-label="What you can do"
      data-reveal
    >
      <article>
        <span className="landing-feature-icon mint">
          <PieChart size={23} />
        </span>
        <h2>Follow the spending</h2>
        <p>
          See monthly categories and merchant totals. Open any total to find the
          individual payments behind it.
        </p>
      </article>
      <article>
        <span className="landing-feature-icon blue">
          <CreditCard size={23} />
        </span>
        <h2>Keep accounts distinct</h2>
        <p>
          Bank activity and credit card purchases, each in their own place. No
          more guessing which account paid.
        </p>
      </article>
      <article>
        <span className="landing-feature-icon violet">
          <SlidersHorizontal size={23} />
        </span>
        <h2>Make it yours</h2>
        <p>
          Review uncertain imports, choose your categories and set a budget only
          when you want one.
        </p>
      </article>
    </section>
  );
}
