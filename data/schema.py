"""Shared feature schema for the federated credit scoring project.

Eight features inspired by the GiveMeSomeCredit (Kaggle) schema, all generated
synthetically — see data/generate_banks.py. The single label is binary:
1 = serious delinquency in the next 24 months, 0 = not.

Note on the protected attribute (`eligibility_group`):
  The model is trained WITHOUT this column — a lender legally cannot use a
  protected class as an input feature under ECOA. The column is stored
  alongside so we can measure disparate impact and demographic parity on
  model outputs after the fact. Treat the synthetic group label as a
  stand-in for any protected attribute (race, sex, age band, etc.).
"""

FEATURES = [
    "revolving_utilization",   # float, ~0..1.5
    "age",                     # int, 18..90
    "num_late_30_59",          # int, small
    "debt_ratio",              # float, >=0
    "monthly_income",          # float, lognormal-ish
    "num_open_credit_lines",   # int, small
    "num_late_90",             # int, small
    "num_dependents",          # int, 0..6
]
LABEL = "label"

# Protected attribute — stored alongside, NEVER fed to the model.
PROTECTED_ATTR = "eligibility_group"  # 0 = group A, 1 = group B

N_FEATURES = len(FEATURES)
COLUMNS = FEATURES + [LABEL]
COLUMNS_WITH_PROTECTED = FEATURES + [LABEL, PROTECTED_ATTR]
