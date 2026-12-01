# AEGIS·V2X — Connected Road Safety & ML Risk Intelligence

A bilingual-ready (English / हिन्दी) road-safety intelligence, hardware-aligned telemetry, and Machine Learning risk-scoring prototype for Indian roads, built with **HTML, CSS, Vanilla JavaScript, and Python (Flask + scikit-learn)**.

AEGIS·V2X pairs official Ministry of Road Transport and Highways (MoRTH) 2020–2024 annual accident extracts with an interactive ML Risk Lab, a simulated SOS/emergency response workflow, live OpenStreetMap hospital discovery, and dual hardware reference architectures (ESP32 Wi-Fi/Telegram & Arduino Uno R3 GSM/SMS). It is an academic/hackathon prototype — not a live emergency service.

---

## Architecture & Tech Stack

| Layer | Technology | Role |
|---|---|---|
| **Frontend** | HTML5, CSS3, Vanilla JS | Responsive warm editorial dashboard (light & dark themes), 5-scene intro film, Web Audio SOS countdown, bilingual EN/हि toggle, interactive ML Risk Lab |
| **Backend** | Python 3, Flask, SQLite (`werkzeug.security`) | Serves web UI & REST APIs, parses MoRTH CSVs from `data/raw/`, optional session auth (`/sign-in`, `/sign-up`), proxies OpenStreetMap Overpass API |
| **Machine Learning** | `scikit-learn`, `pandas`, `numpy`, `matplotlib`, `seaborn`, `joblib` | End-to-end pipeline in both [ml/aegis_ml_pipeline.ipynb](./ml/aegis_ml_pipeline.ipynb) and [ml/train.py](./ml/train.py): CSV cleaning, EDA, feature engineering, 4-model 5-fold Stratified CV benchmark, `GridSearchCV`, OOF threshold tuning, permutation importance |

```text
.
├── app.py                         # Flask server, CSV ingestion, auth, Overpass proxy, ML inference APIs
├── requirements.txt               # Python dependencies
├── ml/
│   ├── aegis_ml_pipeline.ipynb    # Complete interactive Jupyter Notebook (Cleaning, EDA, 4-Model ML, Plots)
│   ├── train.py                   # CLI training script matching the notebook pipeline
│   ├── aegis_risk_model.pkl       # Serialized tuned GradientBoosting Pipeline + optimal threshold
│   └── model_meta.json            # CV benchmark, test metrics, confusion matrix & feature importance
├── data/
│   └── raw/                       # Supplied MoRTH 2020–2024 CSV datasets (national, 36 states, 50 cities)
├── templates/
│   ├── index.html                 # Single-page dashboard + intro film + SOS overlay + ML Risk Lab
│   └── auth.html                  # Optional sign-in / sign-up screen with guest demo bypass
├── static/
│   ├── css/
│   │   ├── globals.css            # Light/dark theme, responsive layout, charts & ML Risk Lab styles
│   │   └── aegis.css              # Intro product film, auth screen & SOS modal styles
│   └── js/
│       ├── aegis.js               # Dashboard controller, API calls, Web Audio SOS & ML Lab UI
│       └── auth.js                # Sign-in / sign-up controller
└── public/                        # App icons & SVG brand assets
```

---

## Onboard Hardware Setups (Device Layer)

AEGIS·V2X supports two modular hardware configurations for vehicle impact/tilt detection and GPS coordinate transmission (operating silently without an onboard buzzer):

### Setup 1: Wi-Fi / Telegram Version
- **ESP32 Development Board** — Main microcontroller with built-in Wi-Fi for cloud/Telegram alert transmission
- **NEO-6M GPS Module (with Ceramic Patch Antenna)** — Real-time latitude/longitude acquisition
- **SW-420 Vibration Sensor Module** — High-sensitivity impact and shock detection
- **MPU 6050** — 6-axis Accelerometer & Gyroscope for sudden deceleration, crash G-force vector, and vehicle rollover/tilt detection
- **Solderless Breadboard & Jumper Wires** — Rapid prototyping and sensor interconnect

### Setup 2: GSM / SMS Version
- **Arduino Uno R3** — Main microcontroller for sensor polling and serial communication
- **SIM800L GSM Module** — Cellular SMS emergency alert dispatch (works without Wi-Fi/internet)
- **NEO-6M GPS Module (with Ceramic Antenna)** — Real-time vehicle location fix
- **SW-420 Vibration Sensor Module** — Impact/shock threshold trigger
- **MPU 6050** — 6-axis Accelerometer & Gyroscope for crash-impact and tilt verification
- **Li-ion Battery Holder** — Dedicated external power supply for SIM800L peak current draw
- **Mini Breadboard & Jumper Wires** — Compact hardware wiring

> **Note:** In the current software prototype, live hardware telemetry is simulated in the dashboard (`Edge Node 07`) and modeled alongside MoRTH 2024 state burden data; see [HARDWARE_PLAN.md](./HARDWARE_PLAN.md) for production gateway, TLS, and safety validation requirements.

---

## Machine Learning Pipeline (`ml/aegis_ml_pipeline.ipynb` & `ml/train.py`)

Both the interactive Jupyter Notebook ([ml/aegis_ml_pipeline.ipynb](./ml/aegis_ml_pipeline.ipynb)) and the automated training script ([ml/train.py](./ml/train.py)) implement a 10-stage workflow:

1. **MoRTH CSV Ingestion & Cleaning:** Parses comma-formatted Indian numbers, handles `"NA"` entries (`Ladakh`), and strips footer/summary rows across `national-2020-2024.csv`, `state-fatalities-2020-2024.csv` (36 States/UTs), and `cities-2023-2024.csv` (50 cities).
2. **4-Panel Exploratory Data Analysis (EDA):** Visualizes 5-year national trends, top 10 fatality states, top 8 crash cities, and YoY fatality shifts.
3. **Feature Engineering:** Generates `is_night`, `log_visibility`, `speed_to_vis_ratio`, `night_fatigue_risk`, `wet_speed_risk`, and MoRTH `state_burden_index`.
4. **4-Model Stratified 5-Fold CV Benchmark:** Evaluates `Logistic Regression`, `Random Forest`, `Gradient Boosting`, and `SVM (RBF Kernel)` inside a leak-free `ColumnTransformer` (`StandardScaler` + `OneHotEncoder`).
5. **Hyperparameter Tuning & Threshold Calibration:** 5-fold `GridSearchCV` on `GradientBoostingClassifier` + out-of-fold F1 threshold optimization (`0.40`), achieving **91.80% test accuracy**, **0.8812 F1-score**, and **0.9780 ROC-AUC**.
6. **Explainability & Serialization:** Computes Permutation Feature Importance (`n_repeats=15`), Confusion Matrix, ROC/PR curves, and exports `ml/aegis_risk_model.pkl` + `ml/model_meta.json` for live Flask inference.

---

## Setup & Run Locally

### 1. Install Python dependencies
```bash
pip install -r requirements.txt
```

### 2. Run the ML Notebook or Training Script
Option A — Run the interactive Jupyter Notebook:
```bash
jupyter notebook ml/aegis_ml_pipeline.ipynb
```
Option B — Run the Python training script directly:
```bash
python ml/train.py
```

### 3. Start the Flask Web Server
```bash
python app.py
```
Open **http://127.0.0.1:5000** in your browser.

---

## REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/dashboard-data` | Parsed MoRTH 2020–2024 national trend, 36 states/UTs, 50 cities, and ML summary |
| `POST` | `/api/predict-risk` | Real-time ML risk score (`0–100`), thresholded class, confidence %, key risk drivers & advice |
| `POST` | `/api/batch-predict` | Batch inference across multiple driving scenarios |
| `GET` | `/api/model-info` | 4-model CV benchmark table, tuned hyperparameters, confusion matrix & permutation importance |
| `GET` | `/api/nearby-hospitals` | Live OpenStreetMap Overpass API query within 5 km radius |
| `GET` | `/api/export-report` | Downloads JSON summary report of MoRTH data and ML metrics |
| `POST` | `/api/auth/sign-up` / `sign-in` / `sign-out` | Optional local SQLite + Werkzeug hashed session authentication |

---

## Documentation

- [LIMITATIONS.md](./LIMITATIONS.md) — Scope, synthetic telemetry boundaries, and safety disclaimers
- [SOURCES.md](./SOURCES.md) — MoRTH datasets, Overpass API, and ML pipeline details
- [HARDWARE_PLAN.md](./HARDWARE_PLAN.md) — ESP32 / Arduino + MPU-6050 / SW-420 / NEO-6M / SIM800L integration & validation plan
- [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) — Step-by-step presentation & hackathon walkthrough
