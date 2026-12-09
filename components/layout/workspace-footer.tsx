"use client";

export default function WorkspaceFooter({ signedIn }: { signedIn: boolean }) {
  return (
    <footer className="footer">
      <span>
        <span className="footer-dot" /> A clearer view, one payment at a time.
      </span>
      <span>
        {signedIn
          ? "Personal workspace"
          : "Sample data · stored in this browser"}
      </span>
    </footer>
  );
}
