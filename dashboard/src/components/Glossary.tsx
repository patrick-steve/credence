/**
 * Definitions for the technical terms that recur in the page, written
 * for a reader who knows machine learning broadly but is new to
 * differential privacy / federated learning specifics.
 */
const entries: { term: string; def: React.ReactNode }[] = [
  {
    term: "AUC",
    def: (
      <>
        Area under the ROC curve. The probability that the model ranks a
        randomly chosen positive (defaulter) above a randomly chosen
        negative. <span className="font-mono">0.5</span> is chance,{" "}
        <span className="font-mono">1.0</span> is perfect.
      </>
    ),
  },
  {
    term: "FedAvg",
    def: (
      <>
        Federated averaging. Each round, every client trains a local copy of
        the model, then a central server averages the resulting weights
        (weighted by sample count) to form the next global model. The
        clients&apos; raw rows never leave them.
      </>
    ),
  },
  {
    term: "DP-SGD",
    def: (
      <>
        Differentially private stochastic gradient descent. Each per-example
        gradient is clipped to a fixed L2 norm{" "}
        <span className="font-mono">C</span>, then Gaussian noise{" "}
        <span className="font-mono">𝒩(0, σ²C²I)</span> is added before the
        SGD step. This bounds the influence of any single row on the released
        model.
      </>
    ),
  },
  {
    term: "ε  (epsilon)",
    def: (
      <>
        The privacy budget. Smaller ε means stronger privacy — the maximum
        log-likelihood ratio that any output can shift by when one row is
        added or removed. Typical research values are{" "}
        <span className="font-mono">1</span> to{" "}
        <span className="font-mono">10</span>.
      </>
    ),
  },
  {
    term: "δ  (delta)",
    def: (
      <>
        The failure probability that the ε bound can be violated. Usually
        fixed to something cryptographically small like{" "}
        <span className="font-mono">10⁻⁵</span> before tuning ε.
      </>
    ),
  },
  {
    term: "Dirichlet α",
    def: (
      <>
        Knob that controls how non-IID the client partitions are. Small α
        produces sharp label skew (one bank holds mostly defaulters); large α
        approaches IID.
      </>
    ),
  },
  {
    term: "non-IID",
    def: (
      <>
        Independently and identically distributed clients are the easy case
        for federation. Real-world institutions differ in customer mix, which
        is the realistic case and the one FedAvg degrades on most.
      </>
    ),
  },
  {
    term: "oracle",
    def: (
      <>
        An off-chain process that posts data to a smart contract. The signing
        key is what the contract trusts; the chain has no way to verify that
        the score corresponds to a correctly-trained model.
      </>
    ),
  },
  {
    term: "RDP accountant",
    def: (
      <>
        Rényi differential privacy. Bookkeeping technique used by Opacus to
        turn the three knobs of DP-SGD (clipping norm{" "}
        <span className="font-mono">C</span>, noise scale{" "}
        <span className="font-mono">σ</span>, sampling rate{" "}
        <span className="font-mono">q</span>) plus the number of steps into a
        tight ε at a chosen δ.
      </>
    ),
  },
];

export function Glossary() {
  return (
    <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-6">
      {entries.map((e) => (
        <div key={e.term} className="border-t border-rule-soft pt-3">
          <dt className="font-display text-[18px] text-ink mb-1.5">{e.term}</dt>
          <dd className="font-serif text-[14.5px] text-ink-2 leading-relaxed max-w-prose">
            {e.def}
          </dd>
        </div>
      ))}
    </dl>
  );
}
