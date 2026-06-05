"use client";

import { useEffect, useState } from "react";
import { loadResults, loadChainSnapshot } from "@/lib/data";
import type { Results, ChainSnapshot } from "@/lib/types";

import { Masthead } from "@/components/Masthead";
import { SectionHeader } from "@/components/SectionHeader";
import { SectionNav } from "@/components/SectionNav";
import { ExecSummary } from "@/components/ExecSummary";
import { TwoUp } from "@/components/TwoUp";
import { Formula } from "@/components/Formula";
import { Callout } from "@/components/Callout";
import { Glossary } from "@/components/Glossary";

import { HeadlineBars } from "@/components/charts/HeadlineBars";
import { HistorySparklines } from "@/components/charts/HistorySparklines";
import { PrivacyUtilityCurve } from "@/components/charts/PrivacyUtilityCurve";
import { SeedErrorBars } from "@/components/charts/SeedErrorBars";
import { NonIidCurve } from "@/components/charts/NonIidCurve";
import { BorrowerTable } from "@/components/BorrowerTable";

import { FedAvgRoundDiagram } from "@/components/illustrations/FedAvgRoundDiagram";
import { DPSGDStepDiagram } from "@/components/illustrations/DPSGDStepDiagram";
import { DirichletPartitionDiagram } from "@/components/illustrations/DirichletPartitionDiagram";
import { OracleSequenceDiagram } from "@/components/illustrations/OracleSequenceDiagram";

export default function Home() {
  const [results, setResults] = useState<Results | null>(null);
  const [chain, setChain] = useState<ChainSnapshot | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([loadResults(), loadChainSnapshot()])
      .then(([r, c]) => {
        setResults(r);
        setChain(c);
      })
      .catch((e: Error) => setErr(e.message));
  }, []);

  if (err) {
    return (
      <main className="mx-auto max-w-prose px-6 py-24 font-serif text-ink">
        <p className="text-ink-faint italic">Could not load results: {err}</p>
      </main>
    );
  }

  if (!results || !chain) {
    return (
      <main className="mx-auto max-w-prose px-6 py-24 font-serif text-ink-faint italic">
        Loading results…
      </main>
    );
  }

  const cfg = results.baseline?.config;

  return (
    <div className="w-full">
      {/* Page-wide horizontal padding only; no max-w cap on the outer */}
      <div className="px-6 md:px-10 lg:px-14 2xl:px-20">
        <Masthead baseline={results.baseline} />
        <ExecSummary results={results} />

        {/* Two-column shell: nav rail (xl+) + main column */}
        <div className="grid grid-cols-1 xl:grid-cols-[200px_minmax(0,1fr)] gap-x-14 pt-10">
          <SectionNav />

          <main className="min-w-0">
            {/* I — Headline */}
            <section id="headline" className="scroll-mt-20">
              <SectionHeader roman="I" title="Headline">
                A six-point AUC drop buys a single-digit privacy budget.
              </SectionHeader>
              <TwoUp
                prose={
                  <>
                    <p className="max-w-prose text-ink-2 mb-6">
                      Three configurations, one shared 6,000-row holdout. The
                      centralized model is the upper bound: a single optimizer
                      sees every borrower. FedAvg respects the institutional
                      boundary at a modest cost; DP-FedAvg additionally bounds
                      any single record&rsquo;s influence on the released
                      weights at a stated budget&nbsp;ε.
                    </p>
                    <Formula
                      expr="AUC(centralized)  >  AUC(FedAvg)  >  AUC(DP-FedAvg)"
                      caption="the order is the order this project predicts and the order the data confirms"
                      align="left"
                    />
                    <Callout label="how to read it">
                      The labelled number above the third bar is ε, the privacy
                      budget actually achieved by the accountant after fifteen
                      rounds. We targeted ε&nbsp;=&nbsp;8 and got ε&nbsp;=&nbsp;7.99.
                    </Callout>
                  </>
                }
                visual={
                  results.baseline && (
                    <div>
                      <HeadlineBars baseline={results.baseline} />
                      <div className="mt-6 pt-5 border-t border-rule-soft">
                        <div className="roman font-display mb-2">per-round AUC on the holdout</div>
                        <HistorySparklines baseline={results.baseline} />
                      </div>
                    </div>
                  )
                }
              />

              <div className="mt-16">
                <div className="roman font-display mb-3">how one FedAvg round actually moves</div>
                <FedAvgRoundDiagram />
              </div>
            </section>

            {/* II — Privacy-utility */}
            {results.privacy_utility && (
              <section id="privacy" className="scroll-mt-20">
                <SectionHeader roman="II" title="Privacy-utility frontier">
                  How much AUC are we paying per unit of privacy?
                </SectionHeader>
                <TwoUp
                  prose={
                    <>
                      <p className="max-w-prose text-ink-2 mb-6">
                        DP-FedAvg is rerun at four target ε values on the same
                        partition and seed. The dashed line marks FedAvg as
                        ε&nbsp;=&nbsp;∞. The x-axis is the ε actually{" "}
                        <em>achieved</em> by the accountant after fifteen
                        rounds, which tracks the target closely under our
                        configuration.
                      </p>
                      <Formula
                        expr="bound:    R · ε   (basic)     ≈ √(R · ln(1/δ)) · ε   (advanced)"
                        caption="the per-round ε we report composes across rounds; for R = 15 and per-round ε = 8 the total bound is about 120 (basic) or about 31 (advanced)"
                        align="left"
                      />
                      <Callout tone="accent" label="diminishing returns">
                        Returns to loosening ε flatten markedly past ε ≈ 10. At
                        ε&nbsp;=&nbsp;1 the model is still well above chance
                        and would, in most realistic uses, be the responsible
                        choice.
                      </Callout>
                    </>
                  }
                  visual={<PrivacyUtilityCurve data={results.privacy_utility} />}
                />

                <div className="mt-16">
                  <div className="roman font-display mb-3">where the privacy guarantee lives</div>
                  <DPSGDStepDiagram />
                  <Callout tone="accent" label="one row, one step">
                    Per-example gradients are clipped so no single row can move
                    the gradient by more than the L2 norm{" "}
                    <span className="font-mono">C</span>. Gaussian noise with
                    standard deviation{" "}
                    <span className="font-mono">σ·C</span> is then added before
                    the SGD step. The accountant turns{" "}
                    <span className="font-mono">(C, σ, q, steps)</span> into the
                    ε we report.
                  </Callout>
                </div>
              </section>
            )}

            {/* III — Seed robustness */}
            {results.seed_robustness && (
              <section id="seeds" className="scroll-mt-20">
                <SectionHeader roman="III" title="Seed robustness">
                  Variance across five seeds, not a single number.
                </SectionHeader>
                <TwoUp
                  prose={
                    <>
                      <p className="max-w-prose text-ink-2 mb-6">
                        Each configuration is rerun with seeds 0 through 4. The
                        bars show mean AUC; whiskers are one standard
                        deviation. The vanilla FedAvg loop is the noisiest of
                        the three; DP-FedAvg, despite the stochastic noise it
                        injects, is more reproducible because the noise scale
                        is fully determined by the privacy budget and the seed.
                      </p>
                      <Callout label="why DP is more reproducible">
                        Two sources of randomness in vanilla FedAvg — model
                        initialization and per-bank loader shuffling — are
                        seed-dependent. DP-SGD adds calibrated Gaussian noise,
                        which is also seed-dependent but bounded by the
                        accountant. Once ε and seed are fixed, the noise
                        injection is deterministic.
                      </Callout>
                    </>
                  }
                  visual={<SeedErrorBars data={results.seed_robustness} />}
                />
              </section>
            )}

            {/* IV — Non-IID */}
            {results.non_iid && (
              <section id="noniid" className="scroll-mt-20">
                <SectionHeader roman="IV" title="Non-IID severity">
                  How federation degrades as the banks specialize.
                </SectionHeader>
                <TwoUp
                  prose={
                    <>
                      <p className="max-w-prose text-ink-2 mb-6">
                        Synthetic Dirichlet partitions, parameterized by α.
                        Small α means each bank holds a very different label
                        distribution&nbsp;— a realistic scenario for
                        institutions with different customer mixes. DP-FedAvg
                        degrades sharply under severe skew while plain FedAvg
                        holds up better.
                      </p>
                      <Formula
                        expr="gap(α)  =  AUC(FedAvg)  −  AUC(DP-FedAvg)"
                        caption="the privacy cost — widens from about 7.6 AUC points at α = 10 to roughly 13.5 at α = 0.1"
                        align="left"
                      />
                      <Callout tone="accent" label="the practical reading">
                        If your member institutions are highly heterogeneous,
                        the federated DP option is more expensive than the
                        headline single-partition number suggests. The
                        threshold-recalibration question (§V) becomes more
                        acute too.
                      </Callout>
                    </>
                  }
                  visual={<NonIidCurve data={results.non_iid} />}
                />

                <div className="mt-16">
                  <div className="roman font-display mb-3">what Dirichlet α is actually doing</div>
                  <DirichletPartitionDiagram />
                </div>
              </section>
            )}

            {/* V — On-chain demo */}
            {results.borrowers && (
              <section id="onchain" className="scroll-mt-20">
                <SectionHeader
                  roman="V"
                  title="On-chain credit gate"
                  caption={
                    chain.contract_address === "0x0000000000000000000000000000000000000000"
                      ? `Snapshot before deployment.`
                      : `Live read from ${chain.network} · contract ${chain.contract_address}`
                  }
                >
                  The DP model lets every defaulter through the same gate.
                </SectionHeader>

                <div className="mb-12">
                  <OracleSequenceDiagram />
                  <Callout label="trust boundary">
                    The bridge&rsquo;s private key is what the contract trusts.
                    Nothing on-chain verifies that the score corresponds to a
                    correctly-trained federated, privacy-respecting model. A
                    future revision replaces the trusted oracle with proofs of
                    correct training.
                  </Callout>
                </div>

                <p className="max-w-prose text-ink-2 mb-6">
                  Five low-risk picks and five actual defaulters, drawn from
                  the holdout. The on-chain score is DP-FedAvg&rsquo;s verdict;
                  the counterfactual column shows what FedAvg would have
                  written for the same borrower against the same threshold.
                  Every gate flip in the rightmost column is a record that
                  defaults in the test set but is rated borrowable on-chain.
                </p>
                <BorrowerTable borrowers={results.borrowers} chain={chain} />
                <Callout tone="accent" label="what compression looks like in production">
                  Across the full 6,000-row holdout, the maximum predicted
                  default probability under DP-FedAvg is{" "}
                  <span className="font-mono">0.324</span>, against FedAvg&rsquo;s{" "}
                  <span className="font-mono">0.972</span>. Of 6,000
                  borrowers, FedAvg places 261 below the 600 threshold;
                  DP-FedAvg places zero. The threshold is not a property of
                  the scorecard alone&nbsp;— it must be recalibrated against
                  the DP-induced distribution.
                </Callout>
              </section>
            )}

            {/* VI — Methodology */}
            <section id="methodology" className="scroll-mt-20">
              <SectionHeader roman="VI" title="Methodology">
                What is real, what is simulated, what the model is.
              </SectionHeader>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-14 gap-y-10">
                <div>
                  <div className="roman font-display mb-3">model</div>
                  <Formula
                    expr="MLP   8 → 32 → 16 → 1     (ReLU, no normalization)"
                    caption="817 trainable parameters; BCEWithLogitsLoss; Adam, lr 1e-3; batch 256; 15 rounds × 1 local epoch"
                    align="left"
                  />
                  <p className="max-w-prose text-ink-2 mt-3 text-[15px]">
                    BatchNorm is incompatible with Opacus&rsquo; per-example
                    gradient computation; LayerNorm gave us nothing empirically
                    and was dropped. The same StandardScaler is fit on the
                    centralized training pool and reused everywhere, so
                    preprocessing variance is held out of the comparison.
                  </p>
                </div>

                <div>
                  <div className="roman font-display mb-3">FedAvg average</div>
                  <Formula
                    expr={"w_{t+1}  =  Σ_i  (n_i / N) · w_{t+1}^{i}"}
                    caption="server averages client weights, weighted by sample count, each round"
                    align="left"
                  />
                  <p className="max-w-prose text-ink-2 mt-3 text-[15px]">
                    The averaging code strips Opacus&rsquo;{" "}
                    <span className="font-mono">_module.</span> prefix
                    defensively, so DP and non-DP state dictionaries align
                    identically before aggregation. This is the single subtle
                    detail that prevented the first version from working.
                  </p>
                </div>

                <div>
                  <div className="roman font-display mb-3">real</div>
                  <ul className="font-serif text-ink-2 text-[15px] space-y-2 max-w-prose">
                    <li>Hand-rolled FedAvg loop over three in-process clients.</li>
                    <li>DP-SGD via Opacus with the RDP accountant.</li>
                    <li>The Solidity contract, deployed and signed by a real key.</li>
                    <li>Every chain call: <span className="font-mono">batchSetScore</span>, <span className="font-mono">getScore</span>, <span className="font-mono">canBorrow</span>.</li>
                  </ul>
                </div>

                <div>
                  <div className="roman font-display mb-3">simulated</div>
                  <ul className="font-serif text-ink-2 text-[15px] space-y-2 max-w-prose">
                    <li>The training data: synthetic, shaped to the GiveMeSomeCredit feature schema.</li>
                    <li>The three banks: non-IID partitions of the synthetic pool.</li>
                    <li>The lending pool downstream of the gate.</li>
                  </ul>
                </div>
              </div>

              <Callout label="the honest limit">
                Federated learning moves trust from the data layer to whoever
                writes the score on-chain. Verifiable federated learning&nbsp;—
                on-chain aggregation, proofs of correct training&nbsp;— is the
                next step. This artifact stops short of that and names the
                oracle explicitly.
              </Callout>
            </section>

            {/* VII — Glossary */}
            <section id="glossary" className="scroll-mt-20">
              <SectionHeader roman="VII" title="Glossary">
                Terms used above, in one place.
              </SectionHeader>
              <Glossary />
            </section>

            {/* Footer */}
            <footer className="mt-24 pt-8 border-t border-rule-soft text-[12px] text-ink-faint font-mono flex flex-wrap gap-x-6 gap-y-2">
              <span>credence</span>
              <span>·</span>
              <span>private research artifact</span>
              <span>·</span>
              <span>data: synthetic, 24k train / 6k holdout</span>
              <span>·</span>
              <span>model: MLP 8→32→16→1</span>
              {cfg && (
                <>
                  <span>·</span>
                  <span>partition: {cfg.partition} · rounds: {cfg.rounds} · seed: {cfg.seed}</span>
                </>
              )}
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
}
