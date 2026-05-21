export type ExperimentStatus = "draft" | "running" | "decided";
export type MetricRole = "primary" | "guardrail";
export type MetricValueType = "binary" | "continuous" | "count";
export type MetricDirection = "increase" | "decrease";

export type Experiment = {
  id: string;
  owner_id: string;
  name: string;
  hypothesis: string | null;
  status: ExperimentStatus;
  launch_condition: string;
  stop_condition: string;
  created_at: string;
  updated_at: string;
};

export type Arm = "A" | "B";

export type Run = {
  id: string;
  experiment_id: string;
  arm: Arm;
  visitors: number;
  conversions: number;
  recorded_at: string;
  created_at: string;
};

export type Metric = {
  id: string;
  experiment_id: string;
  name: string;
  role: MetricRole;
  value_type: MetricValueType;
  unit: string;
  direction: MetricDirection;
  guardrail_threshold_pct: number | null;
  created_at: string;
};
