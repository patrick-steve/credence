import type { Results, ChainSnapshot } from "./types";

export async function loadResults(): Promise<Results> {
  const res = await fetch("/results.json", { cache: "no-store" });
  if (!res.ok) throw new Error(`results.json: ${res.status}`);
  return (await res.json()) as Results;
}

export async function loadChainSnapshot(): Promise<ChainSnapshot> {
  const res = await fetch("/chain_snapshot.json", { cache: "no-store" });
  if (!res.ok) throw new Error(`chain_snapshot.json: ${res.status}`);
  return (await res.json()) as ChainSnapshot;
}
