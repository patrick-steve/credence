"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { loadResults } from "@/lib/data";
import { loadScenarios } from "@/lib/underwriting";
import type { Results } from "@/lib/types";
import type { ScenariosFile } from "@/lib/underwriting";

import { SectionHeader } from "@/components/SectionHeader";
import { Callout } from "@/components/Callout";
import { UnderwritingPipeline } from "@/components/illustrations/UnderwritingPipeline";
import { PricingBandLadder } from "@/components/illustrations/PricingBandLadder";
import { ServicingStateMachine } from "@/components/illustrations/ServicingStateMachine";
import { AdverseActionAnatomy } from "@/components/illustrations/AdverseActionAnatomy";
import { ScenarioCard } from "@/components/product/ScenarioCard";
import { PortfolioMetrics } from "@/components/product/PortfolioMetrics";
import { FairnessPanel } from "@/components/product/FairnessPanel";
import { LiveApplicationForm } from "@/components/product/LiveApplicationForm";

export default function ProductPage() {
  const [scenarios, setScenarios] = useState<ScenariosFile | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([loadScenarios(), loadResults()])
      .then(([s, r]) => {
        setScenarios(s);
        setResults(r);
      })
      .catch((e: Error) => setErr(e.message));
  }, []);

  if (err) {
    return (
      <main className="mx-auto max-w-prose px-6 py-24 font-serif text-ink">
        <p className="text-ink-faint italic">Could not load data: {err}</p>
      </main>
    );
  }
  if (!scenarios || !results) {
    return (
      <main className="mx-auto max-w-prose px-6 py-24 font-serif text-ink-faint italic">
        Loading…
      </main>
    );
  }

  return (
    <main className="w-full">
      <div className="px-6 md:px-10 lg:px-14 2xl:px-20">
        {/* ----- Hero ----- */}
        <header className="border-b border-rule pb-20 pt-24 md:pt-28">
          <div className="font-display text-[14px] uppercase tracking-[0.18em] text-ink-faint mb-8">
            <span className="text-accent">·</span><span className="ml-3">underwriting</span>
          </div>
          <h1 className="font-display text-ink leading-[0.98] text-[clamp(3rem,7.2vw,6.4rem)] tracking-tight max-w-[20ch]">
            A complete lending pipeline
            <br />
            <em className="italic">on top of</em> a privacy-preserving credit model.
          </h1>
          <p className="mt-12 max-w-prose text-ink-2 text-[19px] leading-[1.65]">
            Credence is a working underwriting service. An application comes in;
            the federated, differentially-private model scores the borrower; a
            policy rule engine confirms or denies; approvals are priced by
            risk-band and originated; denials emit an FCRA-shaped adverse-action
            notice with feature-level reasons. Servicing tracks delinquency from
            current through 90-day past due. The page below walks through each
            stage with real outputs from the live service.
          </p>
          <div className="mt-14 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              href="#try"
              className="font-display text-[17px] text-paper bg-ink border border-ink px-6 py-3 hover:opacity-85 transition-opacity"
            >
              Try a live application →
            </Link>
            <Link
              href="#pipeline"
              className="font-display text-[17px] text-ink border-b border-ink px-1 py-3 hover:opacity-70 transition-opacity"
            >
              See the pipeline
            </Link>
            <span className="text-ink-faint">·</span>
            <Link
              href="/research"
              className="font-display text-[17px] text-ink-2 border-b border-ink-faint px-1 py-3 hover:text-ink transition-colors"
            >
              Read the research
            </Link>
          </div>
        </header>

        {/* ----- Pipeline diagram ----- */}
        <section id="pipeline" className="scroll-mt-32">
          <SectionHeader roman="I" title="Pipeline">
            From application to servicing in seven moves.
          </SectionHeader>
          <UnderwritingPipeline />
          <Callout label="why a policy layer">
            The differentially private model alone scores most applicants 800+
            (probabilities compress toward the population mean under ε≈8). A
            policy layer is what makes the system make principled denials —
            DTI ceilings, income floors, recent delinquencies, loan-size caps.
            Of the six scenarios below, every denial is policy-driven; the
            model alone would have approved all of them.
          </Callout>
        </section>

        {/* ----- Live demo ----- */}
        <section id="try" className="scroll-mt-32">
          <SectionHeader roman="II" title="Try it">
            Submit a real application; watch the live service decide.
          </SectionHeader>
          <p className="max-w-prose text-ink-2 text-[17px] leading-relaxed mb-14">
            The form below posts to{" "}
            <span className="font-mono text-[14px]">POST /applications</span>{" "}
            on the running underwriting service and renders the decision
            object as it comes back. Pick a preset to pre-fill, or edit any
            field; submit, and the model scores the borrower, the policy
            engine evaluates its rules, and you get either an APR offer or a
            structured FCRA-shaped adverse-action notice with reason codes.
          </p>
          <LiveApplicationForm scenarios={scenarios.scenarios} />
        </section>

        {/* ----- API surface ----- */}
        <section id="api" className="scroll-mt-32">
          <SectionHeader roman="III" title="API surface">
            One service, four endpoints.
          </SectionHeader>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12 gap-y-8 max-w-chart">
            <ApiEndpoint
              verb="POST"
              path="/applications"
              body={'{ "application_id": "...", ... }'}
              returns={"Decision { approve | deny, score, prob, offer | notice }"}
              notes="Idempotent on application_id. Returns the full decision object including a credit score, the model probability, the policy rules evaluated, and either an APR offer or an adverse-action notice."
            />
            <ApiEndpoint
              verb="POST"
              path="/loans/originate"
              body={"application_id, borrower_id"}
              returns={"Loan { state=current, balance_remaining, monthly_payment }"}
              notes="Originates an approved application. Refuses if the underlying decision was a deny."
            />
            <ApiEndpoint
              verb="POST"
              path="/loans/{id}/repay"
              body={"on_time: bool"}
              returns={"Loan with updated state and balance"}
              notes="Advances one billing period. On-time payments reset delinquency to current; missed payments transition current → 30dpd → 60dpd → 90dpd → charged_off."
            />
            <ApiEndpoint
              verb="GET"
              path="/metrics"
              body=""
              returns={"approval rate, APR distribution, denial reason mix, portfolio state distribution"}
              notes="Aggregated across the append-only decision log and the live loan book."
            />
          </div>
        </section>

        {/* ----- Scenarios ----- */}
        <section id="scenarios" className="scroll-mt-32">
          <SectionHeader roman="IV" title="Six representative scenarios">
            Each application driven through the live service end-to-end.
          </SectionHeader>
          <p className="max-w-prose text-ink-2 text-[17px] leading-relaxed mb-14">
            Each card below shows the application as submitted, the model
            score and policy rules that fired, and the outcome panel — an APR
            offer plus the loan&rsquo;s servicing state for approvals, or a
            structured FCRA-shaped denial notice citing both the policy
            rules and the model attributions for the top reason codes.
          </p>

          <div className="mb-16">
            <div className="roman font-display mb-6">what the servicing state column means</div>
            <ServicingStateMachine />
          </div>

          {scenarios.scenarios.map((s) => (
            <ScenarioCard key={s.application.application_id} scenario={s} />
          ))}
        </section>

        {/* ----- Portfolio metrics ----- */}
        {scenarios.metrics && (
          <section id="metrics" className="scroll-mt-32">
            <SectionHeader roman="V" title="Portfolio metrics">
              What the lender sees, aggregated.
            </SectionHeader>
            <p className="max-w-prose text-ink-2 text-[17px] leading-relaxed mb-14">
              Read from <span className="font-mono text-[14px]">GET /metrics</span> after the
              six scenarios above. Approval rate, average APR, tier
              distribution, denial reason mix, and the live state of every
              originated loan.
            </p>

            <div className="mb-16">
              <div className="roman font-display mb-6">what the pricing tiers are</div>
              <PricingBandLadder />
            </div>

            <PortfolioMetrics m={scenarios.metrics} />

            {scenarios.metrics.pricing.tier_distribution &&
              Object.keys(scenarios.metrics.pricing.tier_distribution).length === 1 && (
                <Callout tone="accent" label="threshold-recalibration finding">
                  Every approval landed in the same pricing tier
                  ({Object.keys(scenarios.metrics.pricing.tier_distribution)[0]}),
                  not because every approved borrower is equally good, but because
                  the DP-trained model&rsquo;s scores all sit in the top of the
                  300–850 range. A lender deploying DP-FedAvg has to recalibrate
                  the pricing bands to the new score distribution&nbsp;— or the
                  whole portfolio gets the prime APR regardless of relative risk.
                </Callout>
              )}
          </section>
        )}

        {/* ----- Fair lending ----- */}
        {results.fairness && (
          <section id="fairness" className="scroll-mt-32">
            <SectionHeader roman="VI" title="Fair-lending audit">
              The synthetic protected attribute, and what each model does to it.
            </SectionHeader>
            <p className="max-w-prose text-ink-2 text-[17px] leading-relaxed mb-14">
              The training data carries a binary{" "}
              <span className="font-mono text-[14px]">eligibility_group</span>{" "}
              attribute, mildly correlated with the default label. The model
              never sees it as a feature&nbsp;— ECOA forbids using a protected
              class as a model input&nbsp;— but the disparate-impact analysis
              measures it on the held-out test set after the fact. Below: the
              standard fair-lending numbers (approval rates, base rates, error
              rates) per group, for each of the three model variants.
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-12 gap-y-12">
              {results.fairness.centralized && (
                <FairnessPanel variant="Centralized" report={results.fairness.centralized} />
              )}
              {results.fairness.fedavg && (
                <FairnessPanel variant="FedAvg" report={results.fairness.fedavg} />
              )}
              {results.fairness.dp_fedavg && (
                <FairnessPanel variant="DP-FedAvg" report={results.fairness.dp_fedavg} />
              )}
            </div>
            <Callout tone="accent" label="the same compression, in fair-lending form">
              Under DP at the conventional threshold, both groups approve at
              100%&nbsp;— the demographic parity ratio is trivially 1.0 and
              the 80% rule passes vacuously. That is not fair lending; it is
              the absence of any lending decision at all. The real audit
              would need to lower the threshold to the percentile that
              matches the historical denial rate, then re-run.
            </Callout>
          </section>
        )}

        {/* ----- Compliance map ----- */}
        <section id="compliance" className="scroll-mt-32">
          <SectionHeader roman="VII" title="How this maps to the regulations">
            FCRA · ECOA / Regulation B · SR 11-7.
          </SectionHeader>

          <div className="mb-20">
            <div className="roman font-display mb-6">anatomy of an adverse-action notice</div>
            <AdverseActionAnatomy />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-12 gap-y-10">
            <ComplianceColumn
              title="FCRA"
              subtitle="Fair Credit Reporting Act"
              points={[
                "Adverse-action notice issued on every denial (notice_id, issued_at, application_id).",
                "Credit score disclosure: model name, score, range, source.",
                "Consumer reporting agency field present in the schema; left null since training data is synthetic.",
              ]}
            />
            <ComplianceColumn
              title="ECOA / Reg B"
              subtitle="Equal Credit Opportunity Act"
              points={[
                "Protected attribute never enters the model — measured post hoc.",
                "Top reason codes drawn from the Fed's official adverse-action sample list.",
                "Age, a prohibited basis for adverse-action reasoning, is suppressed in the notice generator.",
              ]}
            />
            <ComplianceColumn
              title="SR 11-7"
              subtitle="Model Risk Management"
              points={[
                "Model card describing intended use, training data shape, per-slice performance, limits.",
                "Append-only decision log: every score and rule outcome is recorded.",
                "Population stability and ongoing fair-lending metrics surface in /metrics.",
              ]}
            />
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-24 mb-12 pt-8 border-t border-rule-soft text-[12px] text-ink-faint font-mono flex flex-wrap gap-x-6 gap-y-2">
          <span>credence underwriting · v0.1</span>
          <span>·</span>
          <span>service: FastAPI · backend port 8080</span>
          <span>·</span>
          <span>model: federated DP-trained MLP 8→32→16→1</span>
          <span>·</span>
          <Link href="/research" className="underline hover:text-ink">
            see the research artifact →
          </Link>
        </footer>
      </div>
    </main>
  );
}

function ApiEndpoint({
  verb, path, body, returns, notes,
}: {
  verb: string; path: string; body: string; returns: string; notes: string;
}) {
  return (
    <div className="border-t border-rule-soft pt-5">
      <div className="flex items-baseline gap-x-3 mb-2 font-mono">
        <span className="text-accent-dp text-[13px]">{verb}</span>
        <span className="text-ink text-[15px]">{path}</span>
      </div>
      {body && (
        <div className="font-mono text-[12.5px] text-ink-faint mb-1">
          body: <span className="text-ink-2">{body}</span>
        </div>
      )}
      <div className="font-mono text-[12.5px] text-ink-faint mb-3">
        returns: <span className="text-ink-2">{returns}</span>
      </div>
      <p className="font-serif text-[14px] text-ink-2 leading-relaxed max-w-prose">
        {notes}
      </p>
    </div>
  );
}

function ComplianceColumn({
  title, subtitle, points,
}: {
  title: string; subtitle: string; points: string[];
}) {
  return (
    <div>
      <div className="border-t border-rule-soft pt-4 mb-4">
        <div className="font-display text-[26px] text-ink leading-none">{title}</div>
        <div className="font-serif italic text-[13px] text-ink-faint mt-1">{subtitle}</div>
      </div>
      <ul className="font-serif text-[14.5px] text-ink-2 space-y-3 leading-relaxed max-w-prose">
        {points.map((p, i) => (
          <li key={i}>
            <span className="text-accent-dp mr-2">·</span>{p}
          </li>
        ))}
      </ul>
    </div>
  );
}
