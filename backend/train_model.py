from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split


BASE_DIR = Path(__file__).parent
CSV_PATH = BASE_DIR / "environment_training_data.csv"
MODEL_PATH = BASE_DIR / "model.pkl"

FEATURE_COLUMNS = ["temperature", "noise", "light", "air_quality"]
TARGET_COLUMN = "study_score"


def main():
    # This creates a clean training dataset for the prototype.
    # Temperature is Celsius. Noise, light, and air quality are raw 0-1023 sensor indexes.
    data = generate_training_data(row_count=6000)
    data.to_csv(CSV_PATH, index=False)

    x = data[FEATURE_COLUMNS]
    y = data[TARGET_COLUMN]

    x_train, x_test, y_train, y_test = train_test_split(
        x,
        y,
        test_size=0.2,
        random_state=42,
    )

    model = RandomForestRegressor(
        n_estimators=400,
        max_depth=16,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=1,
    )
    model.fit(x_train, y_train)

    predictions = model.predict(x_test)
    mae = mean_absolute_error(y_test, predictions)
    r2 = r2_score(y_test, predictions)

    joblib.dump(model, MODEL_PATH)

    sample = pd.DataFrame(
        [[21, 45, 300, 200]],
        columns=FEATURE_COLUMNS,
    )
    sample_score = float(model.predict(sample)[0])
    sample_status = "Good" if sample_score > 70 else "Bad"

    print("Trained model: RandomForestRegressor")
    print(f"Saved model to: {MODEL_PATH}")
    print(f"Saved training CSV to: {CSV_PATH}")
    print(f"Rows: {len(data)}")
    print(f"Mean absolute error: {mae:.2f}")
    print(f"R2 score: {r2:.3f}")
    print(f"Sample 21C prediction: {sample_score:.2f} ({sample_status})")


def generate_training_data(row_count):
    rng = np.random.default_rng(42)

    temperature = rng.uniform(14, 38, row_count)
    noise = rng.uniform(0, 100, row_count)
    light = rng.uniform(0, 1023, row_count)
    air_quality = rng.uniform(0, 700, row_count)

    scores = []
    for temp_value, noise_value, light_value, air_value in zip(
        temperature,
        noise,
        light,
        air_quality,
    ):
        score = calculate_study_score(temp_value, noise_value, light_value, air_value)
        score += rng.normal(0, 2.0)  # Small noise makes the dataset more realistic.
        scores.append(round(clamp(score, 0, 100), 2))

    return pd.DataFrame(
        {
            "temperature": temperature.round(2),
            "noise": noise.round(2),
            "light": light.round(2),
            "air_quality": air_quality.round(2),
            "study_score": scores,
        }
    )


def calculate_study_score(temperature, noise, light, air_quality):
    temp_score = range_score(temperature, 20, 25, 14, 38)
    noise_score = reverse_range_score(noise, 35, 95)
    light_score = range_score(light, 400, 700, 100, 1050)
    air_score = reverse_range_score(air_quality, 220, 650)

    score = (
        temp_score * 0.30
        + noise_score * 0.25
        + light_score * 0.20
        + air_score * 0.25
    )

    # Compound discomfort matters: warm rooms feel worse when noise, light, or air is also poor.
    if temperature > 28:
        score -= (temperature - 28) * 3.0
    if temperature > 28 and noise > 50:
        score -= 6
    if temperature > 28 and light < 350:
        score -= 5
    if temperature > 28 and air_quality > 240:
        score -= 5

    return score


def range_score(value, ideal_min, ideal_max, minimum, maximum):
    if ideal_min <= value <= ideal_max:
        return 100
    if value < ideal_min:
        return clamp(((value - minimum) / (ideal_min - minimum)) * 100, 0, 100)
    return clamp(((maximum - value) / (maximum - ideal_max)) * 100, 0, 100)


def reverse_range_score(value, good, bad):
    if value <= good:
        return 100
    return clamp(((bad - value) / (bad - good)) * 100, 0, 100)


def clamp(value, minimum, maximum):
    return max(minimum, min(maximum, value))


if __name__ == "__main__":
    main()
