import { ArrowRight, ArrowUp } from "lucide-react";

export default function LandingCta() {
  return (
    <section className="landing-cta" data-reveal>
      <div>
        <span className="landing-eyebrow">TAKE A LOOK AROUND</span>
        <h2>Your next month, a little clearer.</h2>
        <p>
          Explore the sample workspace. Connect your own inbox when you’re
          ready.
        </p>
      </div>
      <a className="button primary" href="/demo">
        Explore demo <ArrowRight size={16} />
      </a>
      <a className="landing-back-top" href="#start">
        Back to top <ArrowUp size={16} />
      </a>
    </section>
  );
}
