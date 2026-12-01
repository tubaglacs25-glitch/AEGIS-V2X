# Limitations and safety

- This is an interactive prototype, not a deployed or production-ready emergency response system.
- **ML model scope:** The scikit-learn `GradientBoostingClassifier` pipeline (`ml/aegis_risk_model.pkl`) is trained on synthetic driving telemetry anchored to MoRTH 2024 state fatality burden statistics, not live vehicle telematics or police FIR crash coordinates. Do not treat predicted risk scores as certified crash probabilities.
- **Authentication & storage:** Optional sign-in/sign-up uses a local SQLite database (`aegis_users.db`) with Flask session cookies for demo convenience. Incident state (`AG-24-118`) is in-memory per browser session and resets on reload.
- **Simulated SOS & dispatch:** SOS countdown, Web Audio alarm, family/hospital alerts, and ambulance status transitions are simulations only. No authorities, hospitals, emergency contacts, or emergency services are notified.
- **Simulated edge nodes:** Vehicle nodes, sensor readings, speed recommendations, and authority approval actions are demo-only. No hardware, roadside infrastructure, or live traffic feed is connected.
- **Geographic resolution:** State and city reports parsed from `data/raw/*.csv` are aggregate tables, not GPS event records. The stylized India graphic is illustrative and not a geospatial choropleth.
- **Hospital discovery:** Nearby facilities come from the public OpenStreetMap Overpass API (via `/api/nearby-hospitals`), which may be unavailable, incomplete, or rate-limited. When Overpass is unreachable, no sample facilities are fabricated. Records do not include confirmed emergency capacity or live bed availability.
- **Device GPS:** Optional, accessed only after pressing "Use my location", and stays in the active session. On permission failure the UI retains the clearly labelled New Delhi demo location.
- **Bilingual UI:** The English/हिन्दी toggle translates primary navigation and Overview labels; some technical/ML diagnostic labels remain in English.
- Do not rely on this prototype for emergency decisions. In an emergency, contact local emergency services directly.
