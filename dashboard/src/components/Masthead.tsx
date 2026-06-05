import { ArchitectureDiagram } from "./ArchitectureDiagram";
import { KeyResult } from "./KeyResult";
import type { Baseline } from "@/lib/types";
import { auc, eps } from "@/lib/format";

export function Masthead({ baseline }: { baseline?: Baseline }) {
  const cfg = baseline?.config;
  const r = baseline?.results;

  return (
    <header className="border-b border-rule pb-20 pt-12 md:pt-16">
      {/* Reproducibility strip */}
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1.5 text-[13px] text-ink-faint font-mono">
        <span className="font-serif italic text-ink">research artifact</span>
        <span>·</span>
        <span>federated credit scoring · differential privacy · oracle bridge</span>
        <span className="grow" />
        <span>partition = {cfg?.partition ?? "—"}</span>
        <span>·</span>
        <span>rounds = {cfg?.rounds ?? "—"}</span>
        <span>·</span>
        <span>seed = {cfg?.seed ?? "—"}</span>
        <span>·</span>
        <span>δ = 1e-5</span>
      </div>

      {/* Headline */}
      <div className="mt-16 grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-x-16 gap-y-12 items-end">
        <div>
          <h1 className="font-display text-ink leading-[0.98] text-[clamp(2.8rem,6.5vw,5.6rem)] tracking-tight">
            Federated credit scoring,
            <br />
            <em className="italic">in the presence of</em> differential privacy.
          </h1>
          <p className="mt-12 max-w-prose text-ink-2 text-[19px] leading-[1.65]">
            Three private institutions jointly train a credit-default model
            without sharing raw data. DP-SGD bounds any single record&rsquo;s
            influence, producing a reported privacy budget&nbsp;ε. The trained
            model runs off-chain; an oracle writes scores into an EVM contract
            that a lending gate consults. Below is the three-way
            comparison&nbsp;— centralized, federated, and federated with
            differential privacy&nbsp;— against a single shared test set,
            plus three diagnostic sweeps and one on-chain artifact.
          </p>
        </div>
        <div className="lg:pl-8">
          <div className="roman font-display mb-5">system at a glance</div>
          <ArchitectureDiagram />
        </div>
      </div>

      {r && (
        <div className="mt-20 grid grid-cols-1 sm:grid-cols-3 gap-y-6 gap-x-12 border-t border-rule-soft pt-10">
          <KeyResult label="Centralized" value={auc(r.centralized.auc)} unit="AUC" />
          <KeyResult label="FedAvg"      value={auc(r.fedavg.auc)}      unit="AUC" />
          <KeyResult label="DP-FedAvg"   value={auc(r.dp_fedavg.auc)}   unit="AUC" hint={`at ε = ${eps(r.dp_fedavg.epsilon)}`} />
        </div>
      )}
    </header>
  );
}
