export type SalaryCurrency = "BDT" | "USD";

type Salary = { min?: number | string; max?: number | string; currency?: string } | null | undefined;

export const currencyOptions: { value: SalaryCurrency; label: string; symbol: string }[] = [
    { value: "BDT", label: "Taka (BDT)", symbol: "৳" },
    { value: "USD", label: "Dollar (USD)", symbol: "$" },
];

/** Jobs saved before currencies existed (and imported jobs) are in US dollars. */
export const salaryCurrency = (salary: Salary): SalaryCurrency =>
    salary?.currency === "BDT" ? "BDT" : "USD";

export const currencySymbol = (currency: SalaryCurrency) => (currency === "BDT" ? "৳" : "$");

/** A salary is worth showing only when at least one end of the range is above zero. */
export const hasSalary = (salary: Salary) => Number(salary?.min) > 0 || Number(salary?.max) > 0;

const formatAmount = (value: number, currency: SalaryCurrency) =>
    new Intl.NumberFormat(currency === "BDT" ? "en-IN" : "en-US", {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        notation: "compact",
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
    }).format(value);

/**
 * Format a job's salary range in its own currency:
 * Taka uses lakh (৳45K, ৳1.5L), dollars use K/M ($45K, $1.5M).
 */
export const salaryFormat = (salary: Salary) => {
    const currency = salaryCurrency(salary);
    const minValue = Number(salary?.min) || 0;
    const maxValue = Number(salary?.max) || 0;
    const min = formatAmount(minValue, currency);
    const max = formatAmount(maxValue, currency);
    const text =
        minValue > 0 && maxValue > 0
            ? minValue === maxValue ? min : `${min} – ${max}`
            : maxValue > 0
              ? `Up to ${max}`
              : minValue > 0
                ? `From ${min}`
                : "";
    return { min, max, text, currency };
};