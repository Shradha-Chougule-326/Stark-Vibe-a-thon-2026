/** "Priya Nair" -> "PN" (used for avatar circles). */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** 1500 -> "₹1,500" */
export const formatMoney = (amount: number) => money.format(amount);
