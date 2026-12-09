import type { Rule } from "../domain";

export function normalizeMerchant(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

// Match merchant identities, not payment networks or arbitrary email footer text.
const merchantCategories: [RegExp, string][] = [
  [
    /\b(big\s?basket|blinkit|blink commerce|zepto|zeptonow|kiranakart|dmart|avenue supermarts|supermarket|grocery|groceries|supermarket grocery supplies|innovative retail concepts)\b/,
    "Groceries",
  ],
  [
    /\b(swiggy|bundl technologies|zomato|eternal limited|cafe|coffee|restaurant|restaurants|starbucks|blue tokai|third wave|domino s|dominos|pizza hut|mcdonald s|mcdonalds|burger king|kfc|eatclub|rebel foods|faasos|behrouz|biryani)\b/,
    "Food & dining",
  ],
  [
    /\b(uber|ola|rapido|metro|irctc ewallet|namma yatri|petrol|fuel|indian oil|indianoil|bharat petroleum|hindustan petroleum|hpcl|bpcl|fastag|parking)\b/,
    "Transport",
  ],
  [
    /\b(amazon(?!\s+pay\b)|amzn|flipkart|myntra|ajio|meesho|nykaa|decathlon|croma|reliance digital|ikea)\b/,
    "Shopping",
  ],
  [
    /\b(netflix|spotify|youtube|google youtube|apple music|apple com bill|hotstar|jiocinema|jiohotstar|prime video|adobe|openai|chatgpt|claude|anthropic|github|notion)\b/,
    "Subscriptions",
  ],
  [
    /\b(airtel|bharti airtel|jio|reliance jio|electricity|electric|broadband|bescom|tata power|adani electricity|mahanagar gas|indraprastha gas|water bill|vodafone|bsnl)\b/,
    "Bills & utilities",
  ],
  [
    /\b(pharmacy|pharmacies|apollo|hospital|clinic|medical|medicines|medicine|netmeds|pharmeasy|tata 1mg|1mg|healthians|practo)\b/,
    "Healthcare",
  ],
  [
    /\b(irctc|indigo|air india|akasa|spicejet|vistara|makemytrip|goibibo|cleartrip|ixigo|redbus|abhibus|booking com|agoda|airbnb|hotel|hotels|oyo)\b/,
    "Travel",
  ],
  [
    /\b(udemy|coursera|unacademy|upgrad|byju s|byjus|college|university|school|tuition)\b/,
    "Education",
  ],
  [
    /\b(bookmyshow|pvr|inox|cinepolis|cinema|playstation|steam games|steamgames)\b/,
    "Entertainment",
  ],
  [/\b(rent|rental payment|house rent)\b/, "Rent"],
];

export type CategorySuggestion = {
  category: string;
  confidence: "high" | "suggested" | "none";
  source: "rule" | "merchant" | "keyword" | "none";
};

const recognizedMerchants =
  /\b(big\s?basket|blinkit|blink commerce|zepto|zeptonow|kiranakart|dmart|avenue supermarts|supermarket grocery supplies|innovative retail concepts|swiggy|bundl technologies|zomato|eternal limited|starbucks|blue tokai|third wave|domino s|dominos|pizza hut|mcdonald s|mcdonalds|burger king|kfc|eatclub|rebel foods|faasos|behrouz|uber|ola|rapido|irctc|namma yatri|indian oil|indianoil|bharat petroleum|hindustan petroleum|hpcl|bpcl|amazon(?!\s+pay\b)|amzn|flipkart|myntra|ajio|meesho|nykaa|decathlon|croma|reliance digital|ikea|netflix|spotify|youtube|apple music|apple com bill|hotstar|jiocinema|jiohotstar|prime video|adobe|openai|chatgpt|claude|anthropic|github|notion|airtel|bharti airtel|jio|reliance jio|bescom|tata power|adani electricity|mahanagar gas|indraprastha gas|vodafone|bsnl|apollo|netmeds|pharmeasy|tata 1mg|1mg|healthians|practo|indigo|air india|akasa|spicejet|vistara|makemytrip|goibibo|cleartrip|ixigo|redbus|abhibus|booking com|agoda|airbnb|oyo|udemy|coursera|unacademy|upgrad|byju s|byjus|bookmyshow|pvr|inox|cinepolis|playstation|steam games|steamgames)\b/;

export function categorySuggestion(
  merchant: string,
  rules: Rule[] = [],
): CategorySuggestion {
  const normalized = normalizeMerchant(merchant);
  if (!normalized || /^(unknown recipient|unknown|rs|inr)$/.test(normalized))
    return { category: "Uncategorized", confidence: "none", source: "none" };
  const custom = rules.find(
    (rule) => normalizeMerchant(rule.merchant) === normalized,
  );
  if (custom)
    return {
      category: custom.category,
      confidence:
        custom.category.trim() &&
        custom.category.trim().toLowerCase() !== "uncategorized"
          ? "high"
          : "none",
      source: "rule",
    };
  const matches = merchantCategories.filter(([pattern]) =>
    pattern.test(normalized),
  );
  if (!matches.length)
    return { category: "Uncategorized", confidence: "none", source: "none" };
  const high =
    recognizedMerchants.test(normalized) &&
    new Set(matches.map(([, category]) => category)).size === 1;
  return {
    category: matches[0][1],
    confidence: high ? "high" : "suggested",
    source: high ? "merchant" : "keyword",
  };
}

export function suggestCategory(merchant: string, rules: Rule[] = []): string {
  return categorySuggestion(merchant, rules).category;
}
