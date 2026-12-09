"use client";
import { HelpCircle, RefreshCw } from "lucide-react";
import { hasSupabase } from "@/lib/supabase";
import Modal from "@/components/ui/modal";
import GoogleMark from "@/components/ui/google-mark";
import { useGoogleSignIn } from "@/hooks/use-google-sign-in";
type SignInDialogProps = {
  busy: boolean;
  onClose: () => void;
};
export default function SignInDialog({ busy, onClose }: SignInDialogProps) {
  const { pending, error, signIn } = useGoogleSignIn();
  return (
    <Modal title="Your personal workspace" onClose={onClose}>
      <p className="modal-description">
        Sign in with your Google account to save your expenses and budgets in
        one personal workspace.
      </p>
      {!hasSupabase ? (
        <div className="setup-warning">
          <HelpCircle size={22} />
          <div>
            <strong>Setup needed before signing in</strong>
            <p>
              Create a Supabase project, apply the included database migration,
              and add its URL and public key to <code>.env.local</code>. Follow
              README.md for Google setup.
            </p>
            <p>You can explore the complete demo while this is configured.</p>
          </div>
        </div>
      ) : (
        <div>
          <button
            className="button secondary full-width google-sign-in"
            disabled={busy || pending}
            onClick={signIn}
          >
            {pending ? (
              <RefreshCw size={20} className="spin" />
            ) : (
              <GoogleMark />
            )}
            {pending ? "Opening Google…" : "Continue with Google"}
          </button>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <p className="source-note">
            This signs you into Spendwise. You’ll choose whether to connect your
            Gmail inboxes separately.
          </p>
        </div>
      )}
    </Modal>
  );
}
