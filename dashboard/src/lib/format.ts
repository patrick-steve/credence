export function auc(n: number | null | undefined, digits = 3): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return n.toFixed(digits);
}

export function eps(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined) return "∞";
  return n.toFixed(digits);
}

export function pct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return (n * 100).toFixed(digits) + "%";
}

export function pm(mean: number | null | undefined, std: number | null | undefined, digits = 3): string {
  return `${auc(mean, digits)} ± ${auc(std, digits)}`;
}

export function shortAddr(a: string): string {
  if (a.length <= 10) return a;
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

export function shortHash(a: string): string {
  if (a.length <= 12) return a;
  return `${a.slice(0, 8)}…${a.slice(-6)}`;
}
