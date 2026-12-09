"use client";
import type { Transaction } from "@/lib/domain";
import { rejectionLabels } from "@/lib/email/payment-evidence";
import { originalEmailUrl } from "@/lib/email/receipt-link";
import { usePagination } from "@/hooks/use-pagination";
import Pagination from "@/components/ui/pagination";

export default function ExcludedImports({
  items,
  busy,
  onRestore,
}: {
  items: Transaction[];
  busy: boolean;
  onRestore: (transaction: Transaction) => void;
}) {
  const { page, setPage } = usePagination(items, 10);
  if (!items.length) return null;
  return (
    <details className="panel excluded-imports">
      <summary>
        Excluded emails <span>{items.length}</span>
      </summary>
      <p>
        These imports are excluded from review, spending totals, budgets, and
        exports. Nothing was deleted from Gmail. Restore any genuine payment to
        review.
      </p>
      <ul>
        {items.slice((page - 1) * 10, page * 10).map((item) => {
          const url = item.receipt ? originalEmailUrl(item.receipt) : undefined;
          return (
            <li key={item.id}>
              <div>
                <strong>{item.receipt?.subject || item.merchant}</strong>
                <small>
                  {
                    rejectionLabels[
                      item.importReview?.reason || "not-confirmed"
                    ]
                  }{" "}
                  · {item.date}
                </small>
                {url && (
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    Open original email
                  </a>
                )}
              </div>
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => onRestore(item)}
              >
                Restore to review
              </button>
            </li>
          );
        })}
      </ul>
      {items.length > 10 && (
        <Pagination
          page={page}
          total={items.length}
          pageSize={10}
          onPageChange={setPage}
        />
      )}
    </details>
  );
}
