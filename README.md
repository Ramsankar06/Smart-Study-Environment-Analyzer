# Smart Study Environment Analyzer

An end-to-end beginner-friendly IoT + ML project:

ESP8266 with real sensors -> FastAPI ML API -> Supabase -> React dashboard

## Project Structure

```text
backend/
  main.py
  model.pkl
  requirements.txt
frontend/
  index.html
  package.json
  src/
    main.jsx
    styles.css
iot/
  esp8266_code.ino
```

## Supabase Table

Create a table named `environment_data` with these columns:

```sql
create table environment_data (
  id bigint generated always as identity primary key,
  temperature double precision not null,
  noise double precision not null,
  light double precision not null,
  air_quality double precision not null,
  study_score double precision not null,
  status text not null,
  created_at timestamptz default now()
);
```

For a simple no-auth demo, make sure your Supabase key has permission to insert and read rows from this table.

## Backend Setup

Open a terminal in the `backend` folder.

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Place your trained model file here:

```text
backend/model.pkl
```

Or train the included Random Forest model and generate `model.pkl`:

```bash
python train_model.py
```

The training script creates a synthetic prototype dataset using researched comfort ranges, trains a `RandomForestRegressor`, writes `environment_training_data.csv`, and saves the trained model as `model.pkl`.

Set environment variables before running the API:

```bash
set SUPABASE_URL=https://your-project.supabase.co
set SUPABASE_KEY=your-supabase-key
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

PowerShell users can set them like this:

```powershell
$env:SUPABASE_URL="https://your-project.supabase.co"
$env:SUPABASE_KEY="your-supabase-key"
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## Example API Request

```bash
curl -X POST http://localhost:8000/predict ^
  -H "Content-Type: application/json" ^
  -d "{\"temperature\":25.5,\"noise\":0.42,\"light\":2.81,\"air_quality\":1.35}"
```

Example response:

```json
{
  "study_score": 82.4,
  "status": "Good"
}
```

## ESP8266 Setup

Open `iot/esp8266_code.ino` in the Arduino IDE.

Install these Arduino libraries:

- ESP8266 board package
- Adafruit BMP280 Library
- Adafruit ADS1X15
- Adafruit SSD1306
- Adafruit GFX Library

Hardware used:

- ESP8266 / NodeMCU
- BMP280 for temperature over I2C
- MQ135 analog output for air quality
- 3-pin LDR module analog output for light
- 3-pin microphone module analog output for noise
- 0.96 inch I2C OLED display
- ADS1115 ADC module for the analog sensors

Why ADS1115? ESP8266 has only one analog input, but this project uses three analog sensors. ADS1115 provides enough analog channels for real readings.

Update these values in the sketch:

```cpp
const char* WIFI_SSID = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* API_URL = "http://YOUR_COMPUTER_IP:8000/predict";
```

Use your computer's local network IP address in `API_URL`. Do not use `localhost`, because on the ESP8266 that means the ESP8266 itself.

The ESP8266 sends this JSON every 5 seconds:

```json
{
  "temperature": 25.5,
  "noise": 0.42,
  "light": 2.81,
  "air_quality": 1.35
}
```

Units used by the project:

- `temperature`: Celsius from BMP280.
- `noise`: microphone raw index from 0-1023. Calibrate to dB(A) for professional acoustic readings.
- `light`: LDR raw index from 0-1023. Calibrate to lux, or use a BH1750 light sensor for easier lux readings.
- `air_quality`: MQ135 raw index from 0-1023. Lower is cleaner unless calibrated differently. Use a dedicated CO2 sensor for reliable ppm.

Useful real-world targets for a study room:

- Temperature: about 20-25C is a good target for comfort and learning. 26-27C may still be acceptable, but warmer rooms can reduce cognitive performance.
- Noise: classrooms generally target about 35 dB(A) background noise for learning. A basic microphone module does not measure dB(A) until calibrated.
- Light: desk/classroom work commonly targets about 300-500 lux. An LDR module does not measure lux accurately until calibrated.
- Air quality: CO2 near or below about 1000 ppm is commonly used as a ventilation comfort benchmark. MQ135 raw analog values are only an air-quality trend unless calibrated.

## Frontend Setup

Open a terminal in the `frontend` folder.

```bash
npm install
```

Create `frontend/.env`:

```text
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_KEY=your-supabase-anon-key
```

Run the React dashboard:

```bash
npm run dev
```

The dashboard auto-refreshes every 5 seconds, shows the latest score and sensor values, and draws a graph for the last 20 records.

## Hosting Ideas

- Host the React frontend on Vercel or Netlify.
- Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` as frontend environment variables on the hosting platform.
- Keep the FastAPI backend on Render, Railway, or any VPS that can run Python.
- Put the hosted backend URL into the ESP8266 sketch as `API_URL`.
- Make the Supabase table readable by the frontend and insertable by the backend for this no-auth demo.

Good interactive upgrades for a demo:

- Add a "Focus Timer" that starts when the study score is Good.
- Add a "Room Health History" page with filters by day.
- Add browser notifications when status changes from Good to Bad.
- Add a leaderboard-style "best study session today" card.
- Add a live Supabase realtime subscription instead of polling every 5 seconds.

## Notes

- `train_model.py` trains a `RandomForestRegressor` demo model and saves it as `model.pkl`.
- You can replace `backend/model.pkl` with your own trained model anytime.
- The model should accept the feature order: `temperature`, `noise`, `light`, `air_quality`.
- The backend inserts every prediction request into Supabase.
