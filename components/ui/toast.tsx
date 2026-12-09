"use client";
import { X } from "lucide-react";

export default function Toast({
  toast,
  onDismiss,
}: {
  toast: string;
  onDismiss: () => void;
}) {
  return (
    <div className="toast" role="status">
      <span>{toast}</span>
      <button
        className="icon-button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss()}
      >
        <X size={16} />
      </button>
    </div>
  );
}
