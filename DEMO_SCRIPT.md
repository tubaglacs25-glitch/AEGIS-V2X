# Hackathon demo walkthrough

**Opening:** "AEGIS·V2X brings official MoRTH road-safety reporting, an end-to-end Python ML crash-risk predictor, and a connected emergency-response workflow into one HTML/CSS/JS + Python interface. Reported data and simulated operations are clearly separated."

1. **Overview:** show 2024 national totals and the 5-year trend parsed from `data/raw/*.csv`, along with Edge Node 07's live ML risk score. Clarify that national figures are annual aggregates, not live feeds.
2. **Risk context:** show state fatality ranking and explain the India map is illustrative (no crash coordinates).
3. **ML Risk Lab:** adjust speed, visibility, time of day, weather, mountain/highway terrain, driver fatigue, and MoRTH state context; click **Predict Risk Score** to trigger real-time `GradientBoostingClassifier` inference via `/api/predict-risk`, inspect the 4-model Stratified CV benchmark & permutation feature importance, and run **Batch test** across 5 scenarios.
4. **Driver:** open the route section, show the labelled New Delhi demo location (or optional device GPS), and view the ML-assisted Safety Monitor.
5. **SOS:** trigger the simulated 10-second Web Audio countdown, point out the "I'm OK — cancel alert" safeguard, then let it expire to generate demo incident `AG-24-118`. State clearly that no emergency service is contacted.
6. **Authority:** show incident `AG-24-118` appearing in the shared session feed alongside MoRTH state comparisons.
7. **Hospitals:** run Overpass discovery via `/api/nearby-hospitals` and note that results are public OpenStreetMap records, not verified emergency intake or capacity (and require internet access).
8. **Analytics:** show the full 36-state/UT and 50-city tables parsed from CSV and call out coverage/aggregate limitations.

**Close:** "The prototype demonstrates a transparent, zero-TypeScript HTML/CSS/JS + Python ML architecture. Live V2X sensors, verified dispatch, real crash-telemetry retraining, and emergency-grade validation are the next engineering milestones."
