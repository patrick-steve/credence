# DESIGN — Credence

A research note on federated credit scoring with differential privacy, and
why the resulting scores are written on-chain by an oracle rather than by a
verifiable training protocol.

This document is intentionally short. It is meant to be read once, end to
end. Numerical results live in `fl/results.json`; the dashboard renders them.

---

## 1. The problem we are addressing

Credit-default models work best when trained on a wide cross-section of
borrowers. In practice the data sits in three or thirty institutions, each
unable or unwilling to share rows with a competitor or a third party. A
central regulator could compel disclosure; in many jurisdictions that move
is politically and legally expensive.

Federated learning offers a stylized answer to this: each institution trains
a local copy of the model and shares only weight updates, which an aggregator
averages. Raw rows never move. Differential privacy adds a second layer: even
the shared updates carry a calibrated amount of noise, so the influence of
any single record on the released model is bounded by a stated budget ε.

The natural follow-up question, the one that motivates this project, is what
to do with the resulting model. We argue that the model itself should stay
off-chain — running large neural networks inside a smart contract is neither
necessary nor affordable — and that what belongs on-chain is the output, a
signed credit score per borrower address, written by an oracle whose role is
named and bounded.

## 2. Why an MLP and not gradient-boosted trees

XGBoost and LightGBM are the conventional baselines on tabular credit data
and they would, on a single-machine version of this problem, beat any
small MLP. They are a poor fit for what we are studying for two reasons.

First, federated boosted trees are an active and unsettled research area;
the existing protocols are either lossy (averaging leaf weights across trees
that were grown independently) or expensive (secure-aggregation over
histograms). A research note is better served by isolating the privacy
question from the federation-protocol question.

Second, DP-SGD has a clean, well-understood privacy accountant. The Opacus
implementation we use returns an ε after R rounds with delta fixed at
10⁻⁵. The same is not true off the shelf for boosted trees.

The MLP we use is small: 8 → 32 → 16 → 1, ReLU between layers, raw logit
output, no normalization layers. Opacus rejects BatchNorm — it would break
the per-example gradient computation — and LayerNorm gave us nothing
empirically, so we left it out. The model is trained with Adam at
lr = 10⁻³ for one local epoch per round, batch size 256, fifteen rounds.
The same StandardScaler is fit on the centralized training pool and reused
by every configuration; this isolates the privacy and federation effects
from preprocessing variance.

## 3. The federated and DP variants

We use a hand-rolled FedAvg loop in `fl/federated.py`. Each round:

1. The server broadcasts the current global weights.
2. Each bank loads them, trains locally for one epoch (with DP-SGD if
   enabled), and returns its updated state dictionary.
3. The server takes the per-parameter weighted mean by client sample count
   and that becomes the next global model.

There is no framework involved. Flower or FedML would also work; the choice
to keep this self-contained reflects how small the loop is and how cleanly
it interacts with Opacus, which wraps the model in a `GradSampleModule` and
prefixes every state-dict key with `_module.`. The averaging code strips
that prefix defensively so DP and non-DP state dictionaries line up
identically before aggregation. This is the single subtle implementation
detail that prevented the first version from working.

For DP-FedAvg, each client constructs a `PrivacyEngine` and calls
`make_private_with_epsilon`, which picks the noise multiplier and gradient
clipping required to land at a target ε after the given number of local
epochs. We use target ε ∈ {1, 3, 8, 30}, target δ = 10⁻⁵, max gradient
norm 1.0. The achieved ε from the accountant is reported, not the target.

## 4. The privacy accounting we report and what it omits

Each client reports its per-round ε, the value the Opacus accountant
returns for one local epoch under the configured noise multiplier. This is
the per-client per-round budget. It is **not** the total budget spent across
the full federated training run.

Composing privacy across R rounds is straightforward but requires a choice.
The basic composition bound is R · ε; the advanced composition bound under
δ' = R · δ is roughly √(2R · ln(1/δ')) · ε + R · ε(e^ε − 1). For our
configuration of R = 15 and per-round ε = 8, that gives a total composed
budget of about 120 under basic composition and roughly 31 under advanced
composition. The dashboard reports the per-round number alongside this
caveat.

The right way to get a tight total accountant is to instantiate a single
`PrivacyEngine` once per client, persist its `RDPAccountant` state across
rounds, and only call `get_epsilon` at the end. We did not implement that
here because the round-by-round wrapper integrates cleanly with FedAvg
weight replacement; doing it tightly would require us to handle the
accountant's state separately from the model. This is a real omission and a
natural next step.

## 5. What the numbers say

The headline run, on the default partition and seed 0:

| configuration | AUC | accuracy | ε (per-round) |
|---|---|---|---|
| Centralized | 0.938 | 0.952 | — |
| FedAvg | 0.870 | 0.901 | — |
| DP-FedAvg | 0.812 | 0.872 | 7.99 |

Federation alone costs about seven AUC points. DP at a single-digit ε costs
another six. Both gaps are small enough that the federated-and-private
model is still a useful classifier; both are large enough to be visible
and to need explanation.

Across five seeds (`experiments/seed_runs.py`):

| configuration | AUC mean ± σ |
|---|---|
| Centralized | 0.937 ± 0.002 |
| FedAvg | 0.887 ± 0.014 |
| DP-FedAvg | 0.808 ± 0.008 |

The seed-variance ordering is the opposite of intuition: FedAvg, not
DP-FedAvg, is the noisiest run. We attribute this to two sources. First,
the FedAvg loop has multiple paths of seed-dependent randomness (model
initialization, per-bank loader shuffling, the order in which client states
are stacked for averaging). Second, DP-SGD's per-step Gaussian noise is
fully determined by the seed and the noise multiplier, which is itself
fully determined by the privacy budget. Once the budget and seed are
fixed, the noise injection is deterministic.

The privacy-utility curve (`experiments/eps_sweep.py`):

| achieved ε | AUC |
|---|---|
| 0.99 | 0.766 |
| 2.99 | 0.795 |
| 7.99 | 0.812 |
| 29.99 | 0.825 |
| ∞ (FedAvg) | 0.870 |

This is the shape we expected and the shape we want to defend. Returns to
loosening ε flatten markedly past ε ≈ 10. The ε = 1 model is still well
above chance and would, in most realistic uses, be the responsible choice.

The non-IID sweep (`experiments/noniid_sweep.py`) is the most interesting
result. As Dirichlet α grows from 0.1 (each bank holding a sharply skewed
label distribution) to 10 (near-IID), FedAvg moves between 0.872 and 0.901,
and DP-FedAvg moves between 0.737 and 0.824. The gap between FedAvg and
DP-FedAvg widens from about 8 AUC points in the near-IID regime to roughly
13 points under severe skew. DP injection hurts more when the per-client
gradient signal is already weak. This is consistent with the general
observation that DP-SGD penalizes small or unbalanced datasets harder than
large balanced ones, and it sharpens the practical advice: if your member
institutions are very heterogeneous, the federated DP option is more
expensive than the headline suggests.

## 5b. An empirical observation about thresholds

While building the on-chain demo we ran into a finding that deserves to be
called out separately. On the 6,000-row holdout, the maximum predicted
default probability under DP-FedAvg at ε = 8 is 0.324, against FedAvg's
0.972. The two distributions, in summary:

```
FedAvg     min 0.000  median 0.059  p95 0.420  max 0.972
DP-FedAvg  min 0.000  median 0.016  p95 0.100  max 0.324
```

As a consequence, the conventional 600 score threshold (which corresponds
to a default probability of about 0.45 under our 300-850 mapping) never
fires under DP-FedAvg. Of the 6,000 test borrowers, FedAvg places 261 below
the threshold, DP-FedAvg places zero. On the five actual defaulters
included in the on-chain demo:

```
                FedAvg score (counterfactual)   DP-FedAvg score (on-chain)
defaulter 1     347                              734
defaulter 2     346                              748
defaulter 3     340                              795
defaulter 4     337                              766
defaulter 5     316                              798
```

DP-FedAvg ranks these individuals correctly (they remain at the bottom of
its score distribution) but its absolute probabilities are compressed
toward the population mean, so the same individuals look borrowable to a
threshold that was perfectly reasonable for the non-private model.

The practical implication is direct. A scorecard's threshold is not a
property of the scorecard; it is a property of the joint (model,
deployment) pair. Migrating a model to DP and inheriting the threshold
silently turns the gate off. The threshold has to be recalibrated against
the DP-induced prediction distribution — typically by matching the
non-private model's denial rate, or by recasting the threshold as a
quantile of the DP-FedAvg score distribution rather than a fixed
probability. The on-chain section of the dashboard surfaces this contrast
by displaying both scores per borrower.

This was not a result we were looking for. It is a small empirical
observation that fell out of trying to make the demo function, and it
strengthens the project's headline claim: real privacy-utility tradeoffs
are not only about AUC.

## 6. The serving architecture

The model is not on-chain. Three layers separate the trained model from the
contract.

The off-chain serving layer is a batch inference step that produces a
borrower-address-to-score map. The mapping from default probability to a
300–850 score is `score = round(300 + (1 − p) × 550)`, clipped to the same
range. This fits a uint16 and matches the conventional credit-score scale.

The oracle bridge (`bridge/write_score.py`) loads the contract ABI from the
Foundry build directory and submits one transaction per borrower batch via
`batchSetScore`. The signer is a single private key held off-chain. This
is the named trust boundary of the project: the contract trusts that the
key holder writes scores from the correctly-trained model, and nothing in
the system verifies that claim.

The on-chain layer is a single contract, `CreditRegistry`, with three
methods: an owner-gated `setScore` and `batchSetScore`, a `view`
`getScore`, and a `view` `canBorrow(address, threshold)` that the lending
gate calls. The contract has no opinion about how the score was produced.
It is, deliberately, the smallest contract that delivers the demo.

## 7. Where this sits among nearby ideas

There are three plausible neighbors to this project, and none of them
quite solves the same problem.

**On-chain credit data.** Systems that derive credit signals from native
on-chain behavior (Spectral, ARCx, Credora) work for borrowers who have a
significant on-chain history and very little for anyone else. They are
exactly the wrong tool for the thin-file population we care most about. We
treat any on-chain signal as supplementary, not as the basis for the score.

**ZK-attested credit scores.** A user can hold a score signed by a trusted
institution and prove on-chain that the score exceeds a threshold without
revealing the score itself. This is elegant but requires the trusted
institution to already exist and already have the model. It does not
explain how that institution should be trained in the first place; that is
the question this project addresses.

**Verifiable federated learning.** On-chain aggregation, where the FedAvg
step itself happens inside a smart contract, with proofs of correct
training submitted by clients, removes the trusted oracle from the loop.
The cost is significant: gas-heavy aggregation, proof generation overhead
on the client side, and a much more involved protocol. We consider this
the right long-term direction and an out-of-scope item for this artifact.

## 8. Honest limitations

The data is synthetic. We are not claiming to have trained a real-world
credit model; we are claiming to have built and verified the FL+DP+oracle
pipeline that one would use to train a real-world credit model. The
synthetic data is shaped to a realistic feature schema (GiveMeSomeCredit)
and is non-IID, but it is not real.

The privacy accounting we report is per-round. A tighter analysis with a
persisted accountant across rounds would be more honest about the total
budget; we name this explicitly above.

The oracle is trusted. Replacing it with verifiable training is the next
step. The project as it stands moves the trust problem rather than
eliminating it: instead of trusting each bank with the data, we trust the
oracle with the model.

The lending pool that consumes the gate decision is not modeled. The
contract returns allow/deny; nothing on the other side of that decision is
real.

## 9. What we did not do, but would do next

- A tighter end-to-end privacy accountant using a persisted RDP accountant
  across federation rounds.
- A larger client count (10, 30, 100) with client subsampling per round, to
  see whether DP-FedAvg benefits from the additional privacy-amplification-
  by-sampling.
- A non-synthetic dataset. The GiveMeSomeCredit features are a deliberate
  choice precisely because real data is available under the right
  agreement, which we did not pursue here.
- A verifiable variant of the aggregation step, at least as a proof of
  concept on a small client count.
