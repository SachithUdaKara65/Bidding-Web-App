export function formatLkr(amount: number): string {
  return `LKR ${amount.toLocaleString("en-LK", { maximumFractionDigits: 2 })}`;
}
