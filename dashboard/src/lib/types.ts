export type MeanStd = { mean: number | null; std: number | null; n?: number };

export type BaselineConfig = {
  partition: string;
  rounds: number;
  local_epochs: number;
  batch_size: number;
  lr: number;
  dp_target_epsilon: number;
  dp_target_delta: number;
  dp_max_grad_norm: number;
  seed: number;
};

export type RoundEntry = {
  round: number;
  auc: number;
  accuracy: number;
  epsilons?: number[];
};

export type Baseline = {
  config: BaselineConfig;
  results: {
    centralized: { auc: number; accuracy: number; history?: RoundEntry[]; wall_time_sec?: number };
    fedavg:      { auc: number; accuracy: number; history?: RoundEntry[]; wall_time_sec?: number };
    dp_fedavg:   { auc: number; accuracy: number; epsilon: number; history?: RoundEntry[]; wall_time_sec?: number };
  };
};

export type PrivacyUtility = {
  partition: string;
  rounds: number;
  seed: number;
  points: {
    target_epsilon: number | null;
    achieved_epsilon: number | null;
    auc: number;
    accuracy?: number;
  }[];
};

export type SeedRobustness = {
  seeds: number[];
  centralized: { auc: MeanStd; accuracy?: MeanStd; per_seed?: { seed: number; auc: number; accuracy: number }[] };
  fedavg:      { auc: MeanStd; accuracy?: MeanStd; per_seed?: { seed: number; auc: number; accuracy: number }[] };
  dp_fedavg:   { auc: MeanStd; accuracy?: MeanStd; epsilon?: MeanStd; per_seed?: { seed: number; auc: number; accuracy: number; epsilon: number }[] };
};

export type NonIid = {
  alphas: number[];
  centralized_reference?: { auc: number; accuracy?: number };
  by_alpha: Record<string, {
    fedavg:    { auc: number; accuracy?: number };
    dp_fedavg: { auc: number; accuracy?: number; epsilon?: number };
  }>;
};

export type Borrower = {
  address: string;
  true_label: 0 | 1;
  prob_default: number;
  score: number;
  /** FedAvg's counterfactual score for the same borrower (optional). */
  score_fedavg?: number;
  prob_default_fedavg?: number;
  prob_default_dp?: number;
  tag: "low_risk" | "high_risk";
};

export type FairnessGroup = {
  group: number;
  n: number;
  approval_rate: number;
  base_rate: number;
  tpr_approve_given_nondefaulter: number;
  fpr_approve_given_defaulter: number;
};

export type FairnessReport = {
  threshold: number;
  demographic_parity_ratio: number;
  disparate_impact_passes_80_rule: boolean;
  tpr_gap: number;
  fpr_gap: number;
  per_group: FairnessGroup[];
};

export type Results = {
  baseline?: Baseline;
  privacy_utility?: PrivacyUtility;
  seed_robustness?: SeedRobustness;
  non_iid?: NonIid;
  borrowers?: Borrower[];
  fairness?: {
    centralized?: FairnessReport;
    fedavg?: FairnessReport;
    dp_fedavg?: FairnessReport;
    calibration_dp_fedavg?: unknown;
  };
};

export type ChainEntry = {
  address: string;
  score: number;
  score_fedavg?: number;
  allow: boolean;
  counterfactual_allow_fedavg?: boolean;
  tx_hash: string;
};

export type ChainSnapshot = {
  network: string;
  chain_id: number;
  contract_address: string;
  threshold: number;
  written_at: string | null;
  entries: ChainEntry[];
};
