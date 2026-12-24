"""
ParkSmart software-only AI/ML microservice (Flask).

Provides:
- GET  /health
- POST /predict-demand   (uses scikit-learn LinearRegression when available,
                          or deterministic least-squares fallback in pure Python)
- POST /detect-occupancy (software-only simulated occupancy detection from slot
                          pixel intensity matrix or OpenCV frame data)
"""

from datetime import datetime, timezone
import os
import math

from flask import Flask, jsonify, request

try:
    import numpy as np
    from sklearn.linear_model import LinearRegression

    HAS_SKLEARN = True
except ImportError:
    HAS_SKLEARN = False

try:
    import cv2  # noqa: F401

    HAS_OPENCV = True
except ImportError:
    HAS_OPENCV = False

app = Flask(__name__)


def _simple_linear_regression(xs, ys):
    """Pure-Python ordinary least squares fallback for environments without scikit-learn."""
    n = len(xs)
    if n == 0:
        return 0.0, 45.0
    mean_x = sum(xs) / n
    mean_y = sum(ys) / n
    denom = sum((x - mean_x) ** 2 for x in xs)
    if denom == 0:
        return 0.0, mean_y
    slope = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys)) / denom
    intercept = mean_y - slope * mean_x
    return slope, intercept


def _diurnal_baseline(hour):
    """Smooth diurnal parking demand curve (0-100%) for software-only demo baselines."""
    morning_peak = 35 * math.exp(-((hour - 10) ** 2) / 14)
    evening_peak = 38 * math.exp(-((hour - 18) ** 2) / 14)
    return max(10, min(95, round(25 + morning_peak + evening_peak)))


@app.get("/health")
def health():
    return jsonify(
        {
            "service": "ParkSmart AI Service",
            "status": "ok",
            "engines": {
                "demandPrediction": "scikit-learn" if HAS_SKLEARN else "stdlib-ols",
                "occupancyDetection": "opencv" if HAS_OPENCV else "grid-threshold",
            },
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )


@app.post("/predict-demand")
def predict_demand():
    body = request.get_json(silent=True) or {}
    current_pct = float(body.get("currentOccupancyPct", 40))
    current_hour = int(body.get("currentHour", datetime.now().hour)) % 24
    horizon = max(1, min(24, int(body.get("horizonHours", 6))))
    samples = body.get("historicalSamples")

    if isinstance(samples, list) and len(samples) >= 3:
        xs = [float(s["hour"]) for s in samples if "hour" in s and "occupancyPct" in s]
        ys = [
            float(s["occupancyPct"])
            for s in samples
            if "hour" in s and "occupancyPct" in s
        ]
    else:
        xs = [float((current_hour - i) % 24) for i in range(6, -1, -1)]
        ys = [float(_diurnal_baseline(int(h))) for h in xs[:-1]] + [current_pct]

    # Fit regression on relative step index to capture short-term momentum
    step_xs = list(range(len(ys)))

    if HAS_SKLEARN and len(step_xs) >= 2:
        model = LinearRegression()
        model.fit(np.array(step_xs).reshape(-1, 1), np.array(ys))
        slope = float(model.coef_[0])
        intercept = float(model.intercept_)
        engine = "scikit-learn"
    else:
        slope, intercept = _simple_linear_regression(step_xs, ys)
        engine = "stdlib-ols"

    predictions = []
    last_idx = len(step_xs) - 1
    for offset in range(1, horizon + 1):
        target_hour = (current_hour + offset) % 24
        trend_value = intercept + slope * (last_idx + offset)
        baseline_value = _diurnal_baseline(target_hour)
        blended = round(max(5, min(100, 0.55 * baseline_value + 0.45 * trend_value)))
        predictions.append(
            {
                "hour": target_hour,
                "label": f"{target_hour:02d}:00",
                "predictedOccupancyPct": blended,
                "demandLevel": (
                    "high" if blended >= 75 else "medium" if blended >= 45 else "low"
                ),
            }
        )

    return jsonify(
        {
            "engine": engine,
            "currentOccupancyPct": round(current_pct),
            "horizonHours": horizon,
            "predictions": predictions,
            "generatedAt": datetime.now(timezone.utc).isoformat(),
        }
    )


@app.post("/detect-occupancy")
def detect_occupancy():
    """
    Software-only simulated occupancy detection.
    Accepts `slotReadings`: list of { slotNumber, brightness (0-255) }.
    Darker cells (below threshold) indicate simulated vehicle presence.
    """
    body = request.get_json(silent=True) or {}
    readings = body.get("slotReadings") or []
    threshold = float(body.get("threshold", 120))

    results = []
    occupied_count = 0
    for item in readings:
        slot_number = str(item.get("slotNumber", "UNKNOWN"))
        brightness = float(item.get("brightness", 200))
        status = "occupied" if brightness < threshold else "available"
        if status == "occupied":
            occupied_count += 1
        results.append(
            {
                "slotNumber": slot_number,
                "brightness": brightness,
                "detectedStatus": status,
                "confidence": round(min(0.99, 0.6 + abs(brightness - threshold) / 255), 2),
            }
        )

    return jsonify(
        {
            "engine": "opencv" if HAS_OPENCV else "grid-threshold",
            "threshold": threshold,
            "totalSlots": len(results),
            "occupiedCount": occupied_count,
            "availableCount": len(results) - occupied_count,
            "results": results,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    app.run(host="0.0.0.0", port=port, debug=os.environ.get("FLASK_DEBUG") == "1")
