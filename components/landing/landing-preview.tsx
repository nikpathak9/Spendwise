import { ArrowUpRight, CreditCard, Landmark, Wallet } from "lucide-react";
import CategoryIcon from "@/components/ui/category-icon";
import { categoryAppearance } from "@/lib/category-appearance";

const sampleCategories = [
  { category: "Travel", amount: "₹12,000", count: 12, value: 12000 },
  { category: "Groceries", amount: "₹8,200", count: 12, value: 8200 },
  { category: "Food & dining", amount: "₹4,650", count: 8, value: 4650 },
];

export default function LandingPreview() {
  return (
    <div
      className="landing-preview"
      aria-label="Illustrative spending preview with sample data"
    >
      <div className="preview-top">
        <span>
          <Wallet size={16} /> Your month
        </span>
        <span className="preview-sample">SAMPLE DATA</span>
      </div>
      <div className="preview-total">
        <span>Monthly spending · INR</span>
        <strong>
          ₹24,850<span>.00</span>
        </strong>
        <small>32 payments, all in one picture.</small>
        <div className="preview-total-bars" aria-hidden="true">
          {[38, 64, 48, 83, 60, 94, 72].map((height, index) => (
            <i key={index} style={{ height: `${height}%` }} />
          ))}
        </div>
      </div>
      <div className="preview-accounts">
        <div>
          <Landmark size={17} />
          <span>
            Bank accounts<strong>₹16,400</strong>
          </span>
        </div>
        <div>
          <CreditCard size={17} />
          <span>
            Credit cards<strong>₹8,450</strong>
          </span>
        </div>
      </div>
      <div className="preview-section-title">
        <strong>Where it went</strong>
        <ArrowUpRight size={16} />
      </div>
      <div className="preview-categories">
        {sampleCategories.map(({ category, amount, count, value }) => (
          <div className="preview-category" key={category}>
            <CategoryIcon category={category} />
            <span>
              {category}
              <small>{count} payments</small>
            </span>
            <strong>{amount}</strong>
            <div className="preview-bar" aria-hidden="true">
              <i
                style={{
                  width: `${(value / 24850) * 100}%`,
                  background: categoryAppearance(category).color,
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="preview-caption">
        A little more organised. A lot more readable.
      </p>
    </div>
  );
}
