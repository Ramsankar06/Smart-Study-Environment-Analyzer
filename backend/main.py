import os
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from supabase import create_client


# The trained model must already exist at backend/model.pkl.
MODEL_PATH = Path(__file__).with_name("model.pkl")


def load_local_env():
    """Load key=value pairs from backend/.env for local development."""
    env_path = Path(__file__).with_name(".env")
    if not env_path.exists():
        return

    for line in env_path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue

        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_local_env()


class SensorInput(BaseModel):
    temperature: float
    noise: float
    light: float
    air_quality: float


class PredictionOutput(BaseModel):
    study_score: float
    status: str


app = FastAPI(title="Smart Study Environment Analyzer API")

# CORS configuration for production
allowed_origins = os.getenv("ALLOWED_ORIGINS", "*").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


model = None
model_load_error = None

if MODEL_PATH.exists():
    try:
        model = joblib.load(MODEL_PATH)
    except Exception as exc:
        model_load_error = str(exc)


def get_supabase_client():
    """Create a Supabase client from environment variables."""
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_key = os.getenv("SUPABASE_KEY")

    if not supabase_url or not supabase_key:
        raise HTTPException(
            status_code=500,
            detail="SUPABASE_URL and SUPABASE_KEY environment variables are required.",
        )

    return create_client(supabase_url, supabase_key)


@app.get("/")
def health_check():
    return {"message": "Smart Study Environment Analyzer API is running"}


@app.post("/predict", response_model=PredictionOutput)
def predict(data: SensorInput):
    if model is None:
        message = "model.pkl was not found. Place your trained model in the backend folder."
        if model_load_error:
            message = f"model.pkl could not be loaded: {model_load_error}"

        raise HTTPException(
            status_code=500,
            detail=message,
        )

    # Keep the feature names and order the same as the model was trained with.
    features = pd.DataFrame(
        [[data.temperature, data.noise, data.light, data.air_quality]],
        columns=["temperature", "noise", "light", "air_quality"],
    )
    prediction = model.predict(features)
    study_score = max(0, min(100, float(prediction[0])))
    status = "Good" if study_score > 70 else "Bad"

    row = {
        "temperature": data.temperature,
        "noise": data.noise,
        "light": data.light,
        "air_quality": data.air_quality,
        "study_score": study_score,
        "status": status,
    }

    supabase = get_supabase_client()
    supabase.table("environment_data").insert(row).execute()

    return {"study_score": study_score, "status": status}
