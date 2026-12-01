"""
AEGIS-V2X — Python Flask Backend + ML Risk Engine
=================================================
Serves the HTML/CSS/Vanilla-JS dashboard, parses MoRTH 2020-2024 CSV datasets,
runs real-time and batch ML risk prediction via scikit-learn, provides optional
session-based authentication (SQLite + Werkzeug), and proxies Overpass API
nearby hospital discovery.
"""

import csv
import json
import math
import os
import re
import secrets
import sqlite3
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

import joblib
import numpy as np
import pandas as pd
from flask import (
    Flask,
    Response,
    jsonify,
    render_template,
    request,
    send_from_directory,
    session,
)
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash

from ml.train import engineer_features

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_RAW_DIR = os.path.join(BASE_DIR, "data", "raw")
ML_MODEL_PATH = os.path.join(BASE_DIR, "ml", "aegis_risk_model.pkl")
ML_META_PATH = os.path.join(BASE_DIR, "ml", "model_meta.json")
DB_PATH = os.path.join(BASE_DIR, "aegis_users.db")

app = Flask(__name__, template_folder="templates", static_folder="static")
app.secret_key = os.environ.get("AEGIS_SECRET_KEY") or secrets.token_hex(32)
CORS(app)


# ── SQLite User Store (replaces better-auth + Drizzle/Postgres) ───────────────
def init_db():
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


init_db()


# ── CSV Parsing Helpers ───────────────────────────────────────────────────────
def parse_int(val):
    if val is None:
        return None
    s = re.sub(r"[,\s]", "", str(val)).strip()
    if s.upper() in {"", "NA", "N/A", "NONE", "-"}:
        return None
    try:
        return int(float(s))
    except ValueError:
        return None


def parse_float(val):
    if val is None:
        return None
    s = re.sub(r"[,\s]", "", str(val)).strip()
    if s.upper() in {"", "NA", "N/A", "NONE", "-"}:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def load_morth_datasets():
    """Load and clean the supplied MoRTH CSV files from data/raw/."""
    national = []
    nat_path = os.path.join(DATA_RAW_DIR, "national-2020-2024.csv")
    if os.path.exists(nat_path):
        with open(nat_path, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                year = str(row.get("Year", "")).strip()
                acc = parse_int(row.get("Accidents"))
                fat = parse_int(row.get("Fatalities"))
                inj = parse_int(row.get("Persons Injured"))
                if year and acc is not None and fat is not None:
                    national.append({
                        "year": year,
                        "accidents": acc,
                        "fatalities": fat,
                        "injuries": inj or 0,
                        "accidents_k": round(acc / 1000.0, 3),
                        "fatalities_k": round(fat / 1000.0, 3),
                    })

    states = []
    states_path = os.path.join(DATA_RAW_DIR, "state-fatalities-2020-2024.csv")
    if os.path.exists(states_path):
        with open(states_path, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                name = str(row.get("State", "")).strip()
                if not name or name.lower() in {"all india", "total"} or name.startswith("#"):
                    continue
                killed_2024 = parse_int(row.get("2024 Killed"))
                if killed_2024 is None:
                    continue
                delta = parse_float(row.get("% change from 2023 to 2024")) or 0.0
                rank_2024 = parse_int(row.get("2024 Ranking")) or 99
                states.append({
                    "name": name,
                    "killed": killed_2024,
                    "killed_2023": parse_int(row.get("2023 Killed")) or 0,
                    "delta": round(delta, 2),
                    "rank": rank_2024,
                })
        states.sort(key=lambda s: s["killed"], reverse=True)

    cities = []
    cities_path = os.path.join(DATA_RAW_DIR, "cities-2023-2024.csv")
    if os.path.exists(cities_path):
        with open(cities_path, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                city = str(row.get("City", "")).strip()
                if not city or city.lower() == "total":
                    continue
                crashes = parse_int(row.get("2024 Accidents"))
                fatalities = parse_int(row.get("2024 Killed"))
                injuries = parse_int(row.get("2024 Injured"))
                if crashes is None:
                    continue
                cities.append({
                    "name": city,
                    "crashes": crashes,
                    "fatalities": fatalities or 0,
                    "injuries": injuries or 0,
                    "rank": parse_int(row.get("2024 Ranking Accidents")) or 99,
                })
        cities.sort(key=lambda c: c["crashes"], reverse=True)

    return national, states, cities


NATIONAL_DATA, STATES_DATA, CITIES_DATA = load_morth_datasets()


def load_imu_analytics():
    """Load and summarize the supplied 8,000-row MPU-6050 IMU + GPS crash CSV."""
    candidates = [
        os.path.join(DATA_RAW_DIR, "road_accident_imu_dataset_8000.csv"),
        os.path.join(BASE_DIR, "data", "uploaded", "road_accident_imu_dataset_8000.csv"),
    ]
    path = next((p for p in candidates if os.path.exists(p)), None)
    if not path:
        return {"available": False}
    try:
        df = pd.read_csv(path)
        crash = df[df["Crash_Label"] == 1]
        normal = df[df["Crash_Label"] == 0]
        samples = []
        for _, r in pd.concat([crash.head(3), normal.head(2)]).iterrows():
            samples.append({
                "timestamp": str(r["Timestamp"]),
                "crash_label": int(r["Crash_Label"]),
                "speed_kmh": round(float(r["Speed_kmh"]), 1),
                "acc_x": round(float(r["Acc_X"]), 3),
                "acc_y": round(float(r["Acc_Y"]), 3),
                "acc_z": round(float(r["Acc_Z"]), 3),
                "gyro_x": round(float(r["Gyro_X"]), 3),
                "gyro_y": round(float(r["Gyro_Y"]), 3),
                "gyro_z": round(float(r["Gyro_Z"]), 3),
                "motion_intensity": round(float(r["Motion_Intensity"]), 3),
                "lat": round(float(r["Latitude"]), 5),
                "lon": round(float(r["Longitude"]), 5),
            })
        return {
            "available": True,
            "source_file": "road_accident_imu_dataset_8000.csv",
            "total_records": int(len(df)),
            "crash_events": int(len(crash)),
            "normal_events": int(len(normal)),
            "crash_rate_pct": round(float(len(crash) / max(len(df), 1) * 100), 2),
            "normal_stats": {
                "mean_speed": round(float(normal["Speed_kmh"].mean()), 1),
                "mean_motion": round(float(normal["Motion_Intensity"].mean()), 2),
                "mean_acc_z": round(float(normal["Acc_Z"].mean()), 2),
            },
            "crash_stats": {
                "mean_speed": round(float(crash["Speed_kmh"].mean()), 1),
                "mean_motion": round(float(crash["Motion_Intensity"].mean()), 2),
                "max_motion": round(float(crash["Motion_Intensity"].max()), 2),
                "mean_acc_x": round(float(crash["Acc_X"].mean()), 2),
                "mean_acc_y": round(float(crash["Acc_Y"].mean()), 2),
                "mean_acc_z": round(float(crash["Acc_Z"].mean()), 2),
            },
            "gps_center": {
                "lat": round(float(df["Latitude"].mean()), 5),
                "lon": round(float(df["Longitude"].mean()), 5),
            },
            "samples": samples,
        }
    except Exception as exc:
        print(f"[WARN] Failed to load IMU analytics: {exc}")
        return {"available": False}


IMU_ANALYTICS = load_imu_analytics()


# ── ML Model Loading ──────────────────────────────────────────────────────────
ML_BUNDLE = None
ML_META = {"available": False, "algorithm": "rule-based"}


def load_ml_artifacts():
    global ML_BUNDLE, ML_META
    if os.path.exists(ML_MODEL_PATH):
        try:
            ML_BUNDLE = joblib.load(ML_MODEL_PATH)
        except Exception as exc:
            print(f"[WARN] Failed to load ML model: {exc}")
            ML_BUNDLE = None
    if os.path.exists(ML_META_PATH):
        try:
            with open(ML_META_PATH, encoding="utf-8") as f:
                ML_META = json.load(f)
        except Exception as exc:
            print(f"[WARN] Failed to load ML metadata: {exc}")


load_ml_artifacts()


def risk_tier_and_color(score):
    if score >= 70:
        return "CRITICAL", "#b64c3f"
    if score >= 50:
        return "HIGH", "#c2673d"
    if score >= 30:
        return "ELEVATED", "#b47b3f"
    return "LOW", "#6c8b74"


def _safe_float(val, default):
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


def _safe_int(val, default):
    try:
        return int(float(val))
    except (TypeError, ValueError):
        return default


def run_ml_inference(payload):
    """Run ML Pipeline inference on a single telemetry dictionary."""
    speed = float(np.clip(_safe_float(payload.get("speed"), 60.0), 0, 180))
    visibility = float(np.clip(_safe_float(payload.get("visibility"), 300.0), 10, 1500))
    time_hour = int(np.clip(_safe_int(payload.get("time_hour"), 12), 0, 23))
    road_type = str(payload.get("road_type", "city")).lower()
    if road_type not in {"city", "highway", "mountain"}:
        road_type = "city"
    traffic_level = str(payload.get("traffic_level", "moderate")).lower()
    if traffic_level not in {"low", "moderate", "heavy"}:
        traffic_level = "moderate"

    weather = str(payload.get("weather", "")).lower()
    rain = 1 if (payload.get("rain") or weather == "rain") else 0
    fog = 1 if (payload.get("fog") or weather == "fog" or visibility < 80) else 0
    fatigue = 1 if payload.get("fatigue") else 0
    state_name = str(payload.get("state", "")).strip()

    state_match = next(
        (s for s in STATES_DATA if s["name"].lower() == state_name.lower()), None
    )
    max_killed = max((s["killed"] for s in STATES_DATA), default=24118)
    state_burden = (
        round(state_match["killed"] / max_killed, 4) if state_match else 0.35
    )

    is_night = int(time_hour >= 22 or time_hour <= 5)

    # Optional MPU-6050 IMU sensor readings (defaults to nominal 1G cruising)
    acc_x = float(np.clip(_safe_float(payload.get("acc_x"), 0.20), -30, 30))
    acc_y = float(np.clip(_safe_float(payload.get("acc_y"), 0.11), -30, 30))
    acc_z = float(np.clip(_safe_float(payload.get("acc_z"), 9.70), -30, 30))
    gyro_x = float(np.clip(_safe_float(payload.get("gyro_x"), 0.02), -10, 10))
    gyro_y = float(np.clip(_safe_float(payload.get("gyro_y"), 0.02), -10, 10))
    gyro_z = float(np.clip(_safe_float(payload.get("gyro_z"), 0.02), -10, 10))
    default_motion = math.sqrt(acc_x**2 + acc_y**2 + acc_z**2) if any(
        k in payload for k in ("acc_x", "acc_y", "acc_z")
    ) else 9.73
    motion_intensity = float(np.clip(_safe_float(payload.get("motion_intensity"), default_motion), 0, 50))

    if ML_BUNDLE is not None:
        raw_df = pd.DataFrame([{
            "speed_kmh": speed,
            "visibility_m": visibility,
            "time_hour": time_hour,
            "rain": rain,
            "fog": fog,
            "driver_fatigue": fatigue,
            "road_type": road_type,
            "traffic_level": traffic_level,
            "state_burden_index": state_burden,
            "acc_x": acc_x,
            "acc_y": acc_y,
            "acc_z": acc_z,
            "gyro_x": gyro_x,
            "gyro_y": gyro_y,
            "gyro_z": gyro_z,
            "motion_intensity": motion_intensity,
        }])
        feat_df = engineer_features(raw_df)[ML_BUNDLE["feature_cols"]]
        prob = float(ML_BUNDLE["pipeline"].predict_proba(feat_df)[0, 1])
        threshold = float(ML_BUNDLE.get("optimal_threshold", 0.50))
        at_risk = bool(prob >= threshold)
        risk_score = int(round(prob * 100))
        confidence = round(max(prob, 1.0 - prob) * 100, 1)
        model_used = ML_BUNDLE.get("algorithm", "Tuned Gradient Boosting")
        ml_enabled = True
    else:
        # Fallback heuristic only if model file is missing
        raw_score = 18.0
        raw_score += max(0.0, (speed - 55.0) * 0.65)
        raw_score += 24.0 if visibility < 100 else (12.0 if visibility < 220 else 0.0)
        raw_score += 14.0 * rain + 16.0 * fog + 12.0 * is_night + 16.0 * fatigue
        raw_score += 14.0 if road_type == "mountain" else (6.0 if road_type == "highway" else 0.0)
        raw_score += 8.0 if traffic_level == "heavy" else 0.0
        prob = float(np.clip(raw_score / 100.0, 0.01, 0.99))
        threshold = 0.50
        at_risk = bool(prob >= threshold)
        risk_score = int(round(prob * 100))
        confidence = round(max(prob, 1.0 - prob) * 100, 1)
        model_used = "Heuristic Fallback (train ml/train.py)"
        ml_enabled = False

    label, color = risk_tier_and_color(risk_score)

    # Explainable contributing drivers
    drivers = []
    if speed > 90:
        drivers.append(f"High vehicle speed ({int(speed)} km/h)")
    if visibility < 150:
        drivers.append(f"Reduced visibility ({int(visibility)} m)")
    if fog:
        drivers.append("Foggy conditions detected")
    if rain:
        drivers.append("Wet road surface (rain)")
    if is_night:
        drivers.append(f"Nighttime driving window ({time_hour:02d}:00)")
    if fatigue:
        drivers.append("Driver fatigue indicator active")
    if road_type == "mountain":
        drivers.append("Mountain terrain gradient & blind curves")
    if traffic_level == "heavy":
        drivers.append("Heavy traffic congestion density")
    if state_match and state_match["killed"] >= 10000:
        drivers.append(f"High-burden state context ({state_match['name']})")
    if motion_intensity >= 11.2 or abs(motion_intensity - 9.81) >= 1.5:
        drivers.append(f"MPU-6050 impact shock detected ({motion_intensity:.2f} m/s²)")
    if not drivers:
        drivers.append("Nominal speed, visibility, IMU motion, and driver state")

    # Actionable recommendations
    advice = []
    if motion_intensity >= 11.2 or abs(motion_intensity - 9.81) >= 1.5:
        advice.append("High-G IMU shock threshold exceeded: verify occupant safety and trigger SOS if unresponsive.")
    if speed > 85 or (visibility < 150 and speed > 55):
        recommended = 50 if visibility < 120 else 70
        advice.append(f"Reduce speed to <= {recommended} km/h for current visibility and road profile.")
    if visibility < 150 or fog:
        advice.append("Enable low-beam fog lamps and double following distance.")
    if rain:
        advice.append("Increase braking gap by 2x due to reduced tyre-road friction.")
    if fatigue:
        advice.append("Fatigue alert: pull over at the next safe rest bay for 15-20 minutes.")
    if is_night and not fatigue:
        advice.append("Night driving window: monitor lane discipline and oncoming glare.")
    if not advice:
        advice.append("Telemetry within safe operating envelope. Continue standard monitoring.")

    return {
        "risk_score": risk_score,
        "probability": round(prob, 4),
        "threshold": threshold,
        "at_risk": at_risk,
        "confidence_pct": confidence,
        "risk_label": label,
        "risk_color": color,
        "model_used": model_used,
        "ml_enabled": ml_enabled,
        "drivers": drivers,
        "advice": advice,
        "state_context": (
            {
                "name": state_match["name"],
                "killed": state_match["killed"],
                "delta": state_match["delta"],
                "rank": state_match["rank"],
            }
            if state_match
            else None
        ),
        "inputs": {
            "speed": speed,
            "visibility": visibility,
            "rain": bool(rain),
            "fog": bool(fog),
            "time_hour": time_hour,
            "road_type": road_type,
            "traffic_level": traffic_level,
            "fatigue": bool(fatigue),
        },
    }


# ── Page Routes ───────────────────────────────────────────────────────────────
@app.route("/")
def index():
    user = session.get("user")
    return render_template(
        "index.html",
        operator_name=user["name"] if user else "Demo visitor",
        is_demo=user is None,
    )


@app.route("/sign-in")
def sign_in_page():
    return render_template("auth.html", mode="sign-in")


@app.route("/sign-up")
def sign_up_page():
    return render_template("auth.html", mode="sign-up")


# ── Auth API Routes ───────────────────────────────────────────────────────────
@app.route("/api/auth/sign-up", methods=["POST"])
def api_sign_up():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()[:80]
    email = str(data.get("email", "")).strip().lower()[:254]
    password = str(data.get("password", ""))

    if not name or not email or len(password) < 8:
        return jsonify({"error": "Provide name, valid email, and password (8+ chars)."}), 400

    pw_hash = generate_password_hash(password)
    now = datetime.now(timezone.utc).isoformat()
    try:
        with sqlite3.connect(DB_PATH) as conn:
            conn.execute(
                "INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
                (name, email, pw_hash, now),
            )
            conn.commit()
    except sqlite3.IntegrityError:
        return jsonify({"error": "An account with this email already exists."}), 409

    session["user"] = {"name": name, "email": email}
    return jsonify({"ok": True, "user": session["user"]})


@app.route("/api/auth/sign-in", methods=["POST"])
def api_sign_in():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute(
            "SELECT name, email, password_hash FROM users WHERE email = ?", (email,)
        ).fetchone()

    if not row or not check_password_hash(row[2], password):
        return jsonify({"error": "Invalid email or password."}), 401

    session["user"] = {"name": row[0], "email": row[1]}
    return jsonify({"ok": True, "user": session["user"]})


@app.route("/api/auth/sign-out", methods=["POST"])
def api_sign_out():
    session.pop("user", None)
    return jsonify({"ok": True})


# ── Dashboard & ML API Routes ─────────────────────────────────────────────────
@app.route("/api/dashboard-data")
def dashboard_data():
    latest = NATIONAL_DATA[-1] if NATIONAL_DATA else {
        "year": "2024", "accidents": 487707, "fatalities": 177175, "injuries": 471441
    }
    return jsonify({
        "national": {
            "year": latest["year"],
            "accidents": latest["accidents"],
            "fatalities": latest["fatalities"],
            "injuries": latest["injuries"],
            "coverage": len(STATES_DATA),
        },
        "trend": NATIONAL_DATA,
        "states": STATES_DATA,
        "cities": CITIES_DATA,
        "imu_analytics": IMU_ANALYTICS,
        "ml_enabled": ML_BUNDLE is not None,
        "ml_summary": {
            "algorithm": ML_META.get("algorithm"),
            "auc_roc": ML_META.get("auc_roc"),
            "accuracy": ML_META.get("accuracy"),
            "f1": ML_META.get("f1"),
        },
    })


@app.route("/api/predict-risk", methods=["POST"])
def predict_risk():
    payload = request.get_json(silent=True) or {}
    try:
        result = run_ml_inference(payload)
        return jsonify(result)
    except Exception as exc:
        return jsonify({"error": f"Prediction failed: {exc}"}), 400


@app.route("/api/batch-predict", methods=["POST"])
def batch_predict():
    scenarios = request.get_json(silent=True) or []
    if not isinstance(scenarios, list):
        return jsonify({"error": "Expected a JSON list of scenarios."}), 400
    results = []
    for sc in scenarios[:20]:
        pred = run_ml_inference(sc)
        results.append({
            "label": sc.get("label", "Scenario"),
            "risk_score": pred["risk_score"],
            "risk_label": pred["risk_label"],
            "risk_color": pred["risk_color"],
            "confidence_pct": pred["confidence_pct"],
            "at_risk": pred["at_risk"],
            "model_used": pred["model_used"],
            "inputs": pred["inputs"],
        })
    return jsonify(results)


@app.route("/api/model-info")
def model_info():
    return jsonify(ML_META)


def _haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


@app.route("/api/nearby-hospitals")
def nearby_hospitals():
    """
    Query OpenStreetMap Nominatim (fast, reliable) with Overpass API fallback
    within ~5 km radius. Returns real OSM facilities sorted by distance.
    """
    lat = request.args.get("lat", 28.6139, type=float)
    lon = request.args.get("lon", 77.2090, type=float)
    delta = 0.055  # ~5-6 km bounding box
    facilities = []
    seen_names = set()
    provider = "OpenStreetMap Nominatim"

    # 1. Primary: OpenStreetMap Nominatim bounded search (fast & reliable)
    for term in ("hospital", "clinic"):
        nom_url = (
            f"https://nominatim.openstreetmap.org/search?"
            f"q={urllib.parse.quote(term)}&format=json"
            f"&viewbox={lon - delta},{lat + delta},{lon + delta},{lat - delta}"
            f"&bounded=1&limit=10&addressdetails=1"
        )
        req = urllib.request.Request(
            nom_url,
            headers={"User-Agent": "AEGIS-V2X-Prototype/2.0 (road-safety-demo)"},
        )
        try:
            with urllib.request.urlopen(req, timeout=8) as resp:
                items = json.loads(resp.read().decode("utf-8"))
            for item in items:
                raw_name = item.get("name") or (item.get("display_name") or "").split(",")[0].strip()
                if not raw_name or raw_name.lower() in seen_names:
                    continue
                h_lat = float(item["lat"])
                h_lon = float(item["lon"])
                dist = _haversine_km(lat, lon, h_lat, h_lon)
                if dist > 8.0:
                    continue
                seen_names.add(raw_name.lower())
                addr = item.get("display_name", "")
                facilities.append({
                    "name": raw_name,
                    "type": item.get("type", term),
                    "lat": h_lat,
                    "lon": h_lon,
                    "distance_km": dist,
                    "address": addr,
                    "osm_url": f"https://www.openstreetmap.org/?mlat={h_lat}&mlon={h_lon}#map=17/{h_lat}/{h_lon}",
                })
        except (urllib.error.URLError, TimeoutError, ValueError):
            continue

    # 2. Fallback: Overpass API if Nominatim returned nothing
    if not facilities:
        provider = "OpenStreetMap Overpass"
        query = (
            f"[out:json][timeout:8];("
            f'node[amenity~"hospital|clinic"](around:5000,{lat},{lon});'
            f'way[amenity~"hospital|clinic"](around:5000,{lat},{lon});'
            f");out center tags;"
        )
        body = urllib.parse.urlencode({"data": query}).encode("utf-8")
        for mirror in (
            "https://overpass-api.de/api/interpreter",
            "https://overpass.kumi.systems/api/interpreter",
        ):
            req = urllib.request.Request(
                mirror,
                data=body,
                headers={
                    "Content-Type": "application/x-www-form-urlencoded",
                    "User-Agent": "AEGIS-V2X-Prototype/2.0",
                },
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=8) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                for elem in data.get("elements", []):
                    tags = elem.get("tags") or {}
                    name = tags.get("name")
                    h_lat = elem.get("lat") or (elem.get("center") or {}).get("lat")
                    h_lon = elem.get("lon") or (elem.get("center") or {}).get("lon")
                    if name and h_lat is not None and h_lon is not None and name.lower() not in seen_names:
                        seen_names.add(name.lower())
                        h_lat, h_lon = float(h_lat), float(h_lon)
                        facilities.append({
                            "name": name,
                            "type": tags.get("amenity", "hospital"),
                            "lat": h_lat,
                            "lon": h_lon,
                            "distance_km": _haversine_km(lat, lon, h_lat, h_lon),
                            "address": tags.get("addr:full") or tags.get("addr:street") or "",
                            "osm_url": f"https://www.openstreetmap.org/?mlat={h_lat}&mlon={h_lon}#map=17/{h_lat}/{h_lon}",
                        })
                if facilities:
                    break
            except (urllib.error.URLError, TimeoutError, ValueError):
                continue

    if not facilities:
        return jsonify({"error": "OpenStreetMap search is temporarily unavailable or returned no facilities."}), 503

    facilities.sort(key=lambda x: x["distance_km"])
    return jsonify({"provider": provider, "facilities": facilities[:12]})


@app.route("/api/route")
def osrm_route():
    """Geocode destination via OpenStreetMap Nominatim and compute driving route via OSRM."""
    from_lat = request.args.get("from_lat", 28.6139, type=float)
    from_lon = request.args.get("from_lon", 77.2090, type=float)
    dest = str(request.args.get("destination", "")).strip()
    if not dest:
        return jsonify({"error": "Destination query is required."}), 400

    nom_url = (
        f"https://nominatim.openstreetmap.org/search?"
        f"q={urllib.parse.quote(dest)}&format=json&limit=1"
    )
    req = urllib.request.Request(
        nom_url,
        headers={"User-Agent": "AEGIS-V2X-Prototype/2.0 (road-safety-demo)"},
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            places = json.loads(resp.read().decode("utf-8"))
        if not places:
            return jsonify({"error": f"Could not find '{dest}' on OpenStreetMap."}), 404
        to_lat = float(places[0]["lat"])
        to_lon = float(places[0]["lon"])
        dest_name = places[0].get("display_name", dest)
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        return jsonify({"error": f"OpenStreetMap geocoding unavailable: {exc}"}), 503

    osrm_url = (
        f"https://router.project-osrm.org/route/v1/driving/"
        f"{from_lon},{from_lat};{to_lon},{to_lat}?overview=full&geometries=geojson"
    )
    req2 = urllib.request.Request(
        osrm_url,
        headers={"User-Agent": "AEGIS-V2X-Prototype/2.0 (road-safety-demo)"},
    )
    try:
        with urllib.request.urlopen(req2, timeout=10) as resp:
            rdata = json.loads(resp.read().decode("utf-8"))
        if not rdata.get("routes"):
            return jsonify({"error": "No driving route found between these coordinates."}), 404
        route = rdata["routes"][0]
        coords = [[c[1], c[0]] for c in route["geometry"]["coordinates"]]
        return jsonify({
            "destination_name": dest_name,
            "from": [from_lat, from_lon],
            "to": [to_lat, to_lon],
            "distance_km": round(route["distance"] / 1000.0, 2),
            "duration_min": max(1, round(route["duration"] / 60.0)),
            "geometry": coords,
        })
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        return jsonify({"error": f"OSRM routing service unavailable: {exc}"}), 503


@app.route("/api/export-report")
def export_report():
    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": "MoRTH Annual Road Accident Report (2020-2024)",
        "national_trend": NATIONAL_DATA,
        "top_10_states_2024": STATES_DATA[:10],
        "top_10_cities_2024": CITIES_DATA[:10],
        "ml_model_summary": {
            "available": ML_META.get("available"),
            "algorithm": ML_META.get("algorithm"),
            "roc_auc": ML_META.get("auc_roc"),
            "f1": ML_META.get("f1"),
            "accuracy": ML_META.get("accuracy"),
        },
    }
    return Response(
        json.dumps(report, indent=2),
        mimetype="application/json",
        headers={"Content-Disposition": "attachment; filename=aegis-v2x-2024-report.json"},
    )


# ── Static public icons ───────────────────────────────────────────────────────
@app.route("/<path:filename>")
def public_assets(filename):
    public_dir = os.path.join(BASE_DIR, "public")
    candidate = os.path.join(public_dir, filename)
    if os.path.isfile(candidate):
        return send_from_directory(public_dir, filename)
    return jsonify({"error": "Not found"}), 404


if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)
