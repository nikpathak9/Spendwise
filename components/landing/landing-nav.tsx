import { ArrowUpRight, Wallet } from "lucide-react";

export default function LandingNav() {
  return (
    <header className="landing-nav">
      <div className="landing-nav-inner">
        <a className="brand" href="/" aria-label="Spendwise home">
          <span className="brand-mark">
            <Wallet size={22} />
          </span>
          spendwise<span className="brand-dot">.</span>
        </a>
        <nav aria-label="About Spendwise">
          <a href="#how-it-works">How it works</a>
          <a href="#gmail-access">Gmail access</a>
        </nav>
        <a className="button secondary landing-nav-demo" href="/demo">
          Try demo <ArrowUpRight size={15} />
        </a>
      </div>
    </header>
  );
}
