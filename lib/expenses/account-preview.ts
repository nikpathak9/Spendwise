import type { Transaction } from "../domain";
import type { PaymentSourceRule } from "../../types/payment-source";
import type {
  AccountFundingSource,
  AccountKind,
  FinancialAccount,
  FinancialAccountSummary,
} from "../../types/account-preview";
import {
  paymentChannel,
  paymentSourceKey,
  paymentSourceName,
} from "./payment-sources";
import { isActiveTransaction } from "./visibility";
import { resolveRegisteredCardIdentities } from "./card-matching";
import { currencyTotals, isInr } from "../currency";

export function accountFundingId(
  transaction: Transaction,
  rules: PaymentSourceRule[],
): string {
  const card = transaction.receipt?.cardIdentity;
  if (card?.status === "identified" && card.issuer && card.type && card.last4)
    return JSON.stringify([
      `EmailCard:${card.issuer}:${card.type}:${card.last4}`,
      "Card",
    ]);
  if (
    card &&
    ["unverified", "ambiguous", "not-card"].includes(card.status) &&
    transaction.method === "Card"
  )
    return JSON.stringify([`UnverifiedCard:${transaction.id}`, "Card"]);
  return JSON.stringify([
    paymentSourceKey(transaction),
    transaction.method === "Card" ? "Card" : paymentChannel(transaction, rules),
  ]);
}
export function canonicalAccountBinding(binding: string): string {
  try {
    const parsed: unknown = JSON.parse(binding);
    if (
      Array.isArray(parsed) &&
      typeof parsed[0] === "string" &&
      parsed[0].startsWith("Card:")
    )
      return JSON.stringify([parsed[0], "Card"]);
  } catch {
    /* Unrecognized historical bindings remain unassigned. */
  }
  return binding;
}
export function accountFundingSources(
  items: Transaction[],
  rules: PaymentSourceRule[],
): AccountFundingSource[] {
  const sources = new Map<string, AccountFundingSource>();
  const observedTypes = new Map<string, Set<string>>();
  for (const transaction of items.filter(isActiveTransaction)) {
    const id = accountFundingId(transaction, rules);
    const channels = observedTypes.get(id) || new Set<string>();
    channels.add(paymentChannel(transaction, rules));
    observedTypes.set(id, channels);
    if (!sources.has(id))
      sources.set(id, {
        id,
        key: paymentSourceKey(transaction),
        channel: paymentChannel(transaction, rules),
        name: paymentSourceName(transaction, rules),
        account: transaction.account,
      });
  }
  for (const source of sources.values()) {
    const channels = observedTypes.get(source.id)!;
    if (channels.has("Credit card") && channels.has("Debit card")) {
      source.channel = "Card type unknown";
      source.name = `Conflicting card alerts · ${source.account}`;
    } else if (channels.has("Credit card")) source.channel = "Credit card";
    else if (channels.has("Debit card")) source.channel = "Debit card";
  }
  return [...sources.values()];
}
const bankName = (text: string) =>
  text.match(
    /\b(HDFC|ICICI|SBI|Axis|Kotak|IDFC|IndusInd|HSBC|Yes Bank|Federal|Canara|Bank of Baroda|Punjab National Bank|AU Small Finance)\b/i,
  )?.[0] || "";

function discoveredAccounts(
  items: Transaction[],
  rules: PaymentSourceRule[],
): FinancialAccount[] {
  const accounts = new Map<string, FinancialAccount>();
  for (const transaction of items.filter(isActiveTransaction)) {
    const channel = paymentChannel(transaction, rules);
    const kind: AccountKind | null =
      ["UPI", "Bank transfer"].includes(channel) &&
      transaction.account.trim().toLowerCase() !== "unidentified account"
        ? "bank"
        : null;
    if (!kind) continue;
    const identity = transaction.account
      .normalize("NFKC")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
    const id = `${kind}:${identity}`;
    const binding = accountFundingId(transaction, rules);
    const label = rules.find(
      (rule) => rule.key === paymentSourceKey(transaction),
    )?.label;
    const bank = bankName(
      `${transaction.account} ${label || ""} ${transaction.receipt?.senderName || ""}`,
    );
    const last4 = transaction.account.match(/\b\d{4}\b/)?.[0] || "";
    const current = accounts.get(id);
    if (current) {
      if (!current.bindings.includes(binding)) current.bindings.push(binding);
      if (!current.bank && bank) {
        current.bank = bank;
        current.name = `${bank} account`;
      }
    } else
      accounts.set(id, {
        id,
        kind,
        name: `${bank || "Bank"} account`,
        bank,
        last4,
        bindings: [binding],
      });
  }
  return [...accounts.values()];
}
export function previewAccounts(
  items: Transaction[],
  rules: PaymentSourceRule[],
  saved: FinancialAccount[],
): FinancialAccount[] {
  // Credit-card profiles are explicitly registered, never inferred from alerts.
  saved = saved.map((account) => ({
    ...account,
    bindings: [...new Set(account.bindings.map(canonicalAccountBinding))],
  }));
  const overrides = new Map(saved.map((account) => [account.id, account]));
  const derived = discoveredAccounts(items, rules).map(
    (account) => overrides.get(account.id) || account,
  );
  const all = [
    ...derived,
    ...saved.filter(
      (account) => !derived.some((item) => item.id === account.id),
    ),
  ];
  const claims = new Map(
    saved.flatMap((account) =>
      account.bindings.map((binding) => [binding, account.id] as const),
    ),
  );
  const assigned = all
    .map((account) => ({
      ...account,
      bindings: account.bindings.filter(
        (binding) => !claims.has(binding) || claims.get(binding) === account.id,
      ),
    }))
    .filter((account) => account.bindings.length || overrides.has(account.id));
  return resolveRegisteredCardIdentities(
    assigned,
    items.filter(isActiveTransaction),
    (item) => accountFundingId(item, rules),
  );
}
export function accountForTransaction(
  transaction: Transaction,
  accounts: FinancialAccount[],
  rules: PaymentSourceRule[],
): FinancialAccount | undefined {
  const binding = accountFundingId(transaction, rules);
  return accounts.find((account) => account.bindings.includes(binding));
}
export function previewAccountSummary(
  account: FinancialAccount,
  items: Transaction[],
  month: string,
  rules: PaymentSourceRule[],
): FinancialAccountSummary {
  const rows = items.filter(
    (item) =>
      isActiveTransaction(item) &&
      item.date.startsWith(month) &&
      account.bindings.includes(accountFundingId(item, rules)),
  );
  const expenses = rows.filter((item) => item.kind === "expense");
  return {
    ...account,
    spending: expenses
      .filter(isInr)
      .reduce((sum, item) => sum + item.amount, 0),
    foreignSpending: currencyTotals(expenses),
    payments: expenses.length,
    reviewCount: rows.filter((item) => item.review).length,
    methods: [...new Set(rows.map((item) => paymentChannel(item, rules)))],
    upiIds: [
      ...new Set(
        rows
          .filter((item) => item.method === "UPI")
          .map(
            (item) =>
              item.payerUpiId ||
              rules.find((rule) => rule.key === paymentSourceKey(item))
                ?.label ||
              "",
          )
          .filter((label) => /^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+$/.test(label)),
      ),
    ],
  };
}
export function accountFromForm(
  data: FormData,
  existing: FinancialAccount | undefined,
  kind: AccountKind,
  sources: AccountFundingSource[],
): FinancialAccount {
  const name = String(data.get("name") || "").trim();
  const bank = String(data.get("bank") || "").trim();
  const last4 = String(data.get("last4") || "").trim();
  if (!name || name.length > 80 || bank.length > 80)
    throw new Error("Enter a name and keep account names under 80 characters.");
  if (last4 && !/^\d{4}$/.test(last4))
    throw new Error("Enter only the last four digits, or leave them blank.");
  const bindings = [...new Set(data.getAll("bindings").map(String))];
  for (const binding of bindings) {
    const source = sources.find((item) => item.id === binding);
    if (!source || !sourceFitsAccount(source, kind))
      throw new Error(
        "Choose payment sources that belong to this account type.",
      );
  }
  return {
    id: existing?.id || `added:${crypto.randomUUID()}`,
    kind,
    name,
    bank,
    last4,
    bindings,
  };
}
export function sourceFitsAccount(
  source: AccountFundingSource,
  kind: AccountKind,
) {
  return kind === "credit"
    ? ["Credit card", "Card type unknown"].includes(source.channel)
    : ["UPI", "Bank transfer", "Debit card", "Card type unknown"].includes(
        source.channel,
      );
}
export function savePreviewAccount(
  existing: FinancialAccount[],
  account: FinancialAccount,
): FinancialAccount[] {
  account = {
    ...account,
    bindings: [...new Set(account.bindings.map(canonicalAccountBinding))],
  };
  return [
    ...existing
      .filter((item) => item.id !== account.id)
      .map((item) => ({
        ...item,
        bindings: item.bindings
          .map(canonicalAccountBinding)
          .filter((binding) => !account.bindings.includes(binding)),
      })),
    account,
  ];
}
