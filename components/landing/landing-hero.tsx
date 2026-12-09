import { ShieldCheck, Sparkles } from "lucide-react";
import GoogleMark from "@/components/ui/google-mark";
import type { useGoogleSignIn } from "@/hooks/use-google-sign-in";
import LandingPreview from "./landing-preview";

export default function LandingHero({
  auth,
  error,
  canSignIn,
}: {
  auth: ReturnType<typeof useGoogleSignIn>;
  error: string;
  canSignIn: boolean;
}) {
  return (
    <section
      className="landing-hero"
      id="start"
      aria-labelledby="landing-title"
    >
      <div className="landing-hero-copy">
        <span className="landing-hero-badge">
          <Sparkles size={14} /> A little clarity goes a long way
        </span>
        <h1 id="landing-title">
          Your money.
          <br />
          <span>A clearer view.</span>
        </h1>
        <p>
          Turn payment alerts into a picture you can actually read. See where
          your money goes, across your bank accounts, UPI and credit cards.
        </p>
        <div className="landing-actions">
          <button
            className="button landing-google-button"
            disabled={auth.pending || !canSignIn}
            onClick={auth.signIn}
          >
            <GoogleMark />
            {auth.pending ? "Opening Google…" : "Continue with Google"}
          </button>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {!canSignIn && (
          <p className="landing-signin-note">
            Sign-in is not available yet. You can explore the demo.
          </p>
        )}
        <div className="landing-hero-trust">
          <ShieldCheck size={16} />
          <span>Sign in first. Connect Gmail only when you choose.</span>
        </div>
      </div>
      <LandingPreview />
      <div className="landing-hero-foot">
        <span>UPI payments</span>
        <i />
        <span>Bank accounts</span>
        <i />
        <span>Credit cards</span>
        <i />
        <span>Your own categories</span>
      </div>
    </section>
  );
}
