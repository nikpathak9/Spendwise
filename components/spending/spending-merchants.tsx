"use client";
import { useMemo, useState } from "react";
import { Search, Store } from "lucide-react";
import type { Currency } from "@/types/currency";
import type { MerchantSelection, MerchantSpending } from "@/types/workspace";
import { usePagination } from "@/hooks/use-pagination";
import Pagination from "@/components/ui/pagination";
import SpendingMerchantRow from "./spending-merchant-row";

export default function SpendingMerchants({
  merchants,
  currency,
  total,
  onSelect,
}: {
  merchants: MerchantSpending[];
  currency: Currency;
  total: number;
  onSelect: (merchant: MerchantSelection) => void;
}) {
  const [query, setQuery] = useState("");
  const rows = useMemo(
    () =>
      merchants.filter((merchant) =>
        merchant.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [merchants, query],
  );
  const { page, setPage } = usePagination(rows, 10);
  return (
    <section
      className="panel spending-merchants"
      aria-label="Monthly merchant spending"
    >
      <div className="panel-heading">
        <div>
          <h2>Spending by merchant</h2>
          <p>
            {merchants.length
              ? "Open a merchant to see its individual payments."
              : "Your merchant payments will appear here."}
          </p>
        </div>
        <span className="spending-group-count">
          {merchants.length} {merchants.length === 1 ? "merchant" : "merchants"}
        </span>
      </div>
      <label className="search spending-merchant-search">
        <Search size={16} />
        <input
          aria-label="Search spending merchants"
          placeholder="Find a merchant, e.g. Zepto…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <ul className="spending-rows">
        {rows.slice((page - 1) * 10, page * 10).map((merchant) => (
          <SpendingMerchantRow
            key={merchant.key}
            merchant={merchant}
            currency={currency}
            total={total}
            onSelect={onSelect}
          />
        ))}
      </ul>
      {!rows.length && (
        <div className="spending-empty">
          <span className="spending-empty-icon">
            <Store size={24} aria-hidden="true" />
          </span>
          <h3>
            {query ? "No matching merchants" : "No merchant payments yet"}
          </h3>
          <p>
            {query
              ? "Try another name or clear your search."
              : "Imported or added expenses for this selection will appear here."}
          </p>
          {query && (
            <button className="button secondary" onClick={() => setQuery("")}>
              Clear search
            </button>
          )}
        </div>
      )}
      {rows.length > 10 && (
        <Pagination
          page={page}
          total={rows.length}
          pageSize={10}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}
