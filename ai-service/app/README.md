# ParkSmart AI Service (Flask)

Software-only AI/ML microservice for:

- **Demand Prediction (`POST /predict-demand`)** — uses `scikit-learn` `LinearRegression` when installed, or a pure-Python ordinary least squares fallback blended with a diurnal parking baseline.
- **Occupancy Detection (`POST /detect-occupancy`)** — evaluates simulated parking bay brightness readings to classify bays as `occupied` or `available`.
- **Health Check (`GET /health`)** — reports active ML/CV engines.

## Running Locally

```bash
cd ai-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app/main.py
```

Default port: `8000` (configure `AI_SERVICE_URL` in `backend/.env` if changed).
