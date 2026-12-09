import { ChevronDown } from "lucide-react";

export default function ConnectionReport({
  label,
  message,
  busy,
}: {
  label: string;
  message?: string;
  busy: boolean;
}) {
  if (!message) return null;
  if (busy)
    return (
      <p className="inbox-progress" role="status">
        {message}
      </p>
    );
  return (
    <details className="connection-report">
      <summary>
        {label}
        <ChevronDown size={15} aria-hidden="true" />
      </summary>
      <p>{message}</p>
    </details>
  );
}
