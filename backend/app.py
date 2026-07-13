from flask import Flask, request, jsonify
import numpy as np

app = Flask(__name__)

def build_assessment(mean, std_dev, high_pct, low_pct):
    if mean >= 200 or high_pct >= 30 or low_pct >= 20 or std_dev >= 60:
        risk = "High"
        explanation = (
            "The readings show a strong pattern of instability or repeated extreme values."
        )
        recommendation = "Consider consulting your doctor as soon as possible."
    elif mean >= 140 or high_pct >= 10 or low_pct >= 10 or std_dev >= 30:
        risk = "Moderate"
        explanation = (
            "The readings show some abnormal values and moderate variability."
        )
        recommendation = "Monitor your readings closely and follow your care plan."
    else:
        risk = "Low"
        explanation = (
            "The readings are mostly within the normal range with limited variability."
        )
        recommendation = "Keep maintaining your current routine and monitoring."
    return risk, explanation, recommendation

@app.post("/assess")
def assess():
    data = request.get_json(silent=True)

    if not data or "readings" not in data:
        return jsonify(error="Missing 'readings' field"), 400

    readings = data["readings"]

    if not isinstance(readings, list) or len(readings) == 0:
        return jsonify(error="Readings must be a non-empty list"), 400

    try:
        values = [float(x) for x in readings]
    except (TypeError, ValueError):
        return jsonify(error="Readings must contain only numeric values"), 400

    arr = np.array(values, dtype=float)
    mean = float(np.mean(arr))
    std_dev = float(np.std(arr))
    high_pct = float(np.mean(arr > 180) * 100)
    low_pct = float(np.mean(arr < 70) * 100)

    risk, explanation, recommendation = build_assessment(
        mean, std_dev, high_pct, low_pct
    )

    return jsonify(
        risk_level=risk,
        mean=round(mean, 2),
        std_dev=round(std_dev, 2),
        high_percentage=round(high_pct, 2),
        low_percentage=round(low_pct, 2),
        explanation=explanation,
        recommendation=recommendation,
    )

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)