"use client";
import { useGoogleSignIn } from "@/hooks/use-google-sign-in";
import { useLandingAuthError } from "@/hooks/use-landing-auth-error";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { hasSupabase } from "@/lib/supabase";
import LandingNav from "./landing-nav";
import LandingHero from "./landing-hero";
import LandingFeatures from "./landing-features";
import LandingHow from "./landing-how";
import LandingAccess from "./landing-access";
import LandingCta from "./landing-cta";

export default function LandingPage() {
  const auth = useGoogleSignIn();
  const returnError = useLandingAuthError();
  const revealRef = useScrollReveal();
  return (
    <div className="landing-page" ref={revealRef}>
      <LandingNav />
      <main className="landing-main">
        <LandingHero
          auth={auth}
          error={auth.error || returnError}
          canSignIn={hasSupabase}
        />
        <LandingFeatures />
        <LandingHow />
        <LandingAccess />
        <LandingCta />
      </main>
      <footer className="landing-footer">
        <span>
          spendwise<span className="brand-dot">.</span>
        </span>
        <p>A clearer view, one payment at a time.</p>
      </footer>
    </div>
  );
}
