# Hardware & telemetry integration plan

The web dashboard's edge nodes (`Edge Node 07`) and ML telemetry inputs are currently simulated in the browser and `ml/aegis_ml_pipeline.ipynb` / `ml/train.py`. The target onboard device designs use two hardware configurations (operating silently with no onboard buzzer):

## Target Hardware Configurations

### Setup 1 — Wi-Fi / Telegram Node
- **ESP32 Development Board** (Wi-Fi microcontroller)
- **NEO-6M GPS Module** with Ceramic Patch Antenna
- **SW-420 Vibration Sensor Module** (impact/shock trigger)
- **MPU 6050** (6-axis Accelerometer & Gyroscope for G-force crash vector & rollover tilt)
- **Solderless Breadboard & Jumper Wires**

### Setup 2 — GSM / SMS Node
- **Arduino Uno R3** (main microcontroller)
- **SIM800L GSM Module** (cellular SMS emergency alerts)
- **NEO-6M GPS Module** with Ceramic Antenna
- **SW-420 Vibration Sensor Module** (impact/shock trigger)
- **MPU 6050** (6-axis Accelerometer & Gyroscope)
- **Li-ion Battery Holder** (dedicated external power supply for SIM800L)
- **Mini Breadboard & Jumper Wires**

## Production Engineering Requirements

Before connecting physical ESP32 or Arduino Uno R3 nodes to a live AEGIS backend, define and validate:

1. **Device identity and trust:** per-device credentials/API keys, secure provisioning, key rotation/revocation, signed firmware (ESP32), and audit trails.
2. **Transport & power stability:** authenticated TLS ingestion (MQTT/HTTPS via managed gateway) for ESP32, or verified GSM webhook relay for SIM800L; dedicated Li-ion regulation to prevent SIM800L brownouts during TX bursts.
3. **Sensor fusion & telemetry schema:** combine `SW-420` digital/analog shock triggers with `MPU 6050` acceleration/gyroscope thresholds to eliminate false triggers from potholes or door slams, paired with `NEO-6M` HDOP/fix validity and UTC timestamps.
4. **ML inference & safety controls:** out-of-distribution (OOD) checks, conservative fallback thresholds, hysteresis before triggering crash SOS alerts, human cancellation window, and fail-safe operation independent of cloud connectivity.
5. **Privacy & resilience:** data minimization, local ring buffering when cellular/Wi-Fi drops, duplicate/idempotent delivery, and controlled-road false-positive/false-negative trials before any alert is treated as operational.
