# Data & model sources

## Supplied MoRTH reports (`data/raw/`)

Parsed directly at runtime by `app.py` (and during ML preparation in `ml/train.py`):

- `data/raw/national-2020-2024.csv`: annual all-India road crashes, fatalities, and persons injured for 2020–2024. Used for national KPI cards and the 5-year trend chart.
- `data/raw/state-fatalities-2020-2024.csv`: fatality totals and year-over-year percentage change across 36 States & UTs for 2020–2024. Used for state rankings and normalized state burden indices in the ML pipeline.
- `data/raw/cities-2023-2024.csv`: crash, fatality, and injury comparisons across 50 selected Indian cities.

Values are reported annual totals from the Ministry of Road Transport and Highways (MoRTH), not live incident feeds or exposure-adjusted rates.

## Machine Learning pipeline (`ml/train.py`)

- **Model family:** 4-algorithm Stratified 5-Fold CV benchmark (`LogisticRegression`, `RandomForestClassifier`, `GradientBoostingClassifier`, `SVC`) with `StandardScaler` + `OneHotEncoder` inside a `ColumnTransformer`.
- **Tuning & calibration:** 5-fold `GridSearchCV` + out-of-fold F1 decision-threshold optimization.
- **Training data:** 2,500 synthetic roadway telemetry records anchored to MoRTH 2024 state fatality burden scores.

## External service

Nearby hospitals/clinics/doctors are queried from the public OpenStreetMap Overpass API at runtime (5 km search radius) via `/api/nearby-hospitals`. Internet connectivity and service availability are required. Returned facilities are not verified for emergency intake, trauma capability, beds, or staffing.

## Visualization

State risk marks in Overview are an illustrative, state-level aggregate visualization, not geocoded crash locations. No crash coordinates were provided and none are fabricated.
