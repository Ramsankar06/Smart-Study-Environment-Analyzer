import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Gauge,
  Lightbulb,
  Mic,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Thermometer,
  TrendingUp,
  Wind,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import "./styles.css";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const demoRecords = [
  { temperature: 24, noise: 28, light: 520, air_quality: 150, study_score: 93, status: "Good", created_at: new Date(Date.now() - 95000).toISOString() },
  { temperature: 25, noise: 32, light: 610, air_quality: 170, study_score: 89, status: "Good", created_at: new Date(Date.now() - 80000).toISOString() },
  { temperature: 27, noise: 38, light: 580, air_quality: 210, study_score: 76, status: "Good", created_at: new Date(Date.now() - 65000).toISOString() },
  { temperature: 29, noise: 52, light: 340, air_quality: 250, study_score: 58, status: "Bad", created_at: new Date(Date.now() - 50000).toISOString() },
  { temperature: 26, noise: 35, light: 560, air_quality: 180, study_score: 82, status: "Good", created_at: new Date(Date.now() - 35000).toISOString() },
  { temperature: 23, noise: 24, light: 640, air_quality: 140, study_score: 95, status: "Good", created_at: new Date(Date.now() - 20000).toISOString() },
];

const metricConfig = {
  temperature: {
    label: "Temperature",
    unit: "°C",
    icon: Thermometer,
    ideal: "20-25 °C target, 26-27 °C acceptable",
    color: "from-rose-500 to-orange-400",
    summary: "Measured in Celsius. Research points to a mild room as best for comfort and learning; warmer rooms reduce performance.",
    min: 14,
    max: 38,
    score(value) {
      return rangeScore(value, 20, 25, 14, 38);
    },
  },
  noise: {
    label: "Noise index",
    unit: "raw",
    icon: Mic,
    ideal: "Lower is better; calibrate to dB(A) for standards",
    color: "from-sky-500 to-cyan-400",
    summary: "Analog microphone value shown as a raw index. For a hosted demo, calibrate it to dB(A); classrooms target about 35 dB(A).",
    min: 0,
    max: 100,
    score(value) {
      return reverseRangeScore(value, 35, 95);
    },
  },
  light: {
    label: "Light index",
    unit: "raw",
    icon: Lightbulb,
    ideal: "Calibrate to lux; study desks target about 300-500 lux",
    color: "from-amber-400 to-yellow-300",
    summary: "LDR value shown as a raw index. For real lighting standards, calibrate it to lux or use a BH1750 sensor.",
    min: 0,
    max: 1023,
    score(value) {
      return rangeScore(value, 400, 700, 100, 1050);
    },
  },
  air_quality: {
    label: "Air quality",
    unit: "raw",
    icon: Wind,
    ideal: "Lower is better; CO₂ comfort target is near or below 1000 ppm",
    color: "from-emerald-500 to-teal-400",
    summary: "MQ135 value shown as a raw air-quality index. It is useful for trends, but ppm needs calibration or a dedicated CO₂ sensor.",
    min: 0,
    max: 700,
    score(value) {
      return reverseRangeScore(value, 220, 650);
    },
  },
};

function App() {
  const [records, setRecords] = useState(supabase ? [] : demoRecords);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState("");
  const [live, setLive] = useState(true);
  const [selectedMetric, setSelectedMetric] = useState("temperature");
  const [focusSeconds, setFocusSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [simValues, setSimValues] = useState({
    temperature: 24,
    noise: 30,
    light: 550,
    air_quality: 160,
  });

  async function fetchLatestData() {
    if (!supabase) {
      setError("Demo data is showing because Supabase keys are not configured.");
      setLoading(false);
      return;
    }

    const { data, error: fetchError } = await supabase
      .from("environment_data")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setRecords((data || []).reverse());
      setError("");
    }

    setLoading(false);
  }

  useEffect(() => {
    fetchLatestData();
  }, []);

  useEffect(() => {
    if (!live) return undefined;
    const intervalId = setInterval(fetchLatestData, 5000);
    return () => clearInterval(intervalId);
  }, [live]);

  const latest = records[records.length - 1];

  useEffect(() => {
    if (!latest) return;
    setSimValues({
      temperature: Number(latest.temperature) || 0,
      noise: Number(latest.noise) || 0,
      light: Number(latest.light) || 0,
      air_quality: Number(latest.air_quality) || 0,
    });
  }, [latest?.created_at]);

  useEffect(() => {
    if (!timerRunning) return undefined;
    const intervalId = setInterval(() => {
      setFocusSeconds((seconds) => {
        if (seconds <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return seconds - 1;
      });
    }, 1000);
    return () => clearInterval(intervalId);
  }, [timerRunning]);

  const score = Number(latest?.study_score) || 0;
  const status = latest?.status || "Waiting";
  const roomActions = getRoomActions(latest);
  const selectedConfig = metricConfig[selectedMetric];
  const selectedValue = latest?.[selectedMetric];
  const selectedHealth = selectedConfig.score(Number(selectedValue) || 0);
  const simulatedScore = calculateSimulatedScore(simValues);

  return (
    <main className="min-h-screen bg-[#edf2ef] text-[#101915]">
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
        <header className="overflow-hidden rounded-lg border border-white/80 bg-[#111916] text-white shadow-soft">
          <div className="grid gap-8 p-5 sm:p-7 lg:grid-cols-[1.35fr_0.65fr] lg:p-8">
            <div className="flex min-w-0 flex-col justify-between gap-8">
              <div>
                <div className="mb-5 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-300/10 px-3 py-1 text-xs font-bold uppercase tracking-normal text-emerald-100">
                    <Sparkles size={14} />
                    Live study room monitor
                  </span>
                  <span className="rounded-full border border-white/15 px-3 py-1 text-xs font-semibold text-white/70">
                    Updates every 5 seconds
                  </span>
                </div>
                <h1 className="max-w-4xl text-4xl font-black leading-none tracking-normal sm:text-6xl lg:text-7xl">
                  Smart Study Environment Analyzer
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-7 text-white/68 sm:text-lg">
                  ESP8266 sensor readings, ML scoring, Supabase history, and practical room actions in one dashboard.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-extrabold text-[#111916] transition hover:bg-emerald-100"
                  onClick={fetchLatestData}
                  type="button"
                  title="Refresh now"
                >
                  <RefreshCw size={17} />
                  Refresh
                </button>
                <button
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/18 px-4 text-sm font-extrabold text-white transition hover:bg-white/10"
                  onClick={() => setLive((value) => !value)}
                  type="button"
                  title={live ? "Pause live refresh" : "Resume live refresh"}
                >
                  {live ? <Pause size={17} /> : <Play size={17} />}
                  {live ? "Live" : "Paused"}
                </button>
              </div>
            </div>

            <div className="grid content-between gap-4 rounded-lg border border-white/12 bg-white/[0.06] p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold uppercase text-white/50">Current score</p>
                  <p className="mt-2 text-6xl font-black leading-none">{loading ? "--" : formatNumber(score)}%</p>
                </div>
                <StatusBadge status={status} />
              </div>
              <ScoreRing value={score} />
            </div>
          </div>
        </header>

        {error && (
          <div className="flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            <AlertTriangle size={18} />
            {error}
          </div>
        )}

        <section className="grid gap-4 lg:grid-cols-4">
          {Object.entries(metricConfig).map(([key, config]) => (
            <SensorCard
              active={selectedMetric === key}
              config={config}
              key={key}
              onClick={() => setSelectedMetric(key)}
              value={latest?.[key]}
            />
          ))}
        </section>

        <section className="grid gap-4 lg:grid-cols-[1.45fr_0.85fr]">
          <article className="rounded-lg border border-[#d7e1dc] bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase tracking-normal text-[#687a73]">Last 20 records</p>
                <h2 className="mt-1 text-2xl font-black tracking-normal">Study score trend</h2>
              </div>
              <TrendingUp className="text-emerald-700" size={24} />
            </div>
            <LineChart records={records} />
          </article>

          <article className="rounded-lg border border-[#d7e1dc] bg-white p-5 shadow-sm">
            <p className="text-xs font-black uppercase tracking-normal text-[#687a73]">Selected metric</p>
            <div className="mt-3 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black tracking-normal">{selectedConfig.label}</h2>
                <p className="mt-2 text-sm leading-6 text-[#62726c]">{selectedConfig.summary}</p>
              </div>
              <MetricIcon config={selectedConfig} />
            </div>
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between text-sm font-bold">
                <span>Reading health</span>
                <span>{Math.round(selectedHealth)}%</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-[#e8efeb]">
                <div
                  className={`h-full rounded-full ${healthBarClass(selectedHealth)} transition-all duration-700`}
                  style={{ width: `${selectedHealth}%` }}
                />
              </div>
              <p className="mt-3 text-sm font-semibold text-[#62726c]">Ideal: {selectedConfig.ideal}</p>
            </div>

            <div className="mt-6 border-t border-[#e2e9e5] pt-5">
              <p className="text-xs font-black uppercase tracking-normal text-[#687a73]">Room actions</p>
              <div className="mt-3 space-y-3">
                {roomActions.map((item) => (
                  <div className="flex gap-3 rounded-lg bg-[#f6f9f7] p-3" key={item}>
                    <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-700" size={18} />
                    <p className="text-sm font-semibold leading-6 text-[#2d3d37]">{item}</p>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </section>

        <section className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
          <article className="rounded-lg border border-[#d7e1dc] bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-normal text-[#687a73]">Focus session</p>
                <h2 className="mt-1 text-2xl font-black tracking-normal">25 minute timer</h2>
              </div>
              <Clock className="text-emerald-700" size={24} />
            </div>
            <div className="mt-7 text-6xl font-black leading-none">{formatTimer(focusSeconds)}</div>
            <p className="mt-3 text-sm font-semibold leading-6 text-[#62726c]">
              Start a focus session anytime. Use the room score as guidance while the timer runs.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#111916] px-4 text-sm font-black text-white transition hover:bg-emerald-800"
                onClick={() => setTimerRunning((value) => !value)}
                type="button"
              >
                {timerRunning ? <Pause size={17} /> : <Play size={17} />}
                {timerRunning ? "Pause" : "Start"}
              </button>
              <button
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d7e1dc] px-4 text-sm font-black text-[#24342e] transition hover:bg-[#f3f7f5]"
                onClick={() => {
                  setTimerRunning(false);
                  setFocusSeconds(25 * 60);
                }}
                type="button"
              >
                <RotateCcw size={17} />
                Reset
              </button>
            </div>
          </article>

          <article className="rounded-lg border border-[#d7e1dc] bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-normal text-[#687a73]">What-if controls</p>
              <h2 className="mt-1 text-2xl font-black tracking-normal">Preview reading changes</h2>
              </div>
              <Gauge className="text-emerald-700" size={24} />
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {Object.entries(metricConfig).map(([key, config]) => (
                <SliderControl
                  config={config}
                  key={key}
                  onChange={(value) => setSimValues((current) => ({ ...current, [key]: value }))}
                  value={simValues[key]}
                />
              ))}
            </div>
            <div className="mt-6 rounded-lg bg-[#111916] p-4 text-white">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-white/55">Estimated score</p>
                  <p className="mt-1 text-4xl font-black">{Math.round(simulatedScore)}%</p>
                </div>
                <StatusBadge status={simulatedScore > 70 ? "Good" : "Bad"} />
              </div>
            </div>
          </article>
        </section>
      </section>
    </main>
  );
}

function StatusBadge({ status }) {
  const good = status === "Good";
  return (
    <div
      className={`inline-flex h-12 items-center gap-2 rounded-lg px-4 text-sm font-black ${
        good ? "animate-pulseGlow bg-emerald-300 text-[#073b2e]" : "bg-rose-200 text-rose-950"
      }`}
    >
      <Activity size={18} />
      {status}
    </div>
  );
}

function SensorCard({ active, config, onClick, value }) {
  const health = config.score(Number(value) || 0);
  return (
    <button
      className={`group rounded-lg border bg-white p-5 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-soft ${
        active ? "border-[#111916] ring-2 ring-emerald-300" : "border-[#d7e1dc]"
      }`}
      onClick={onClick}
      type="button"
    >
      <div className="flex items-start justify-between gap-3">
        <MetricIcon config={config} />
        <span className="rounded-full bg-[#eef5f1] px-2.5 py-1 text-xs font-black text-[#47645a]">
          {Math.round(health)}%
        </span>
      </div>
      <p className="mt-6 text-sm font-black uppercase tracking-normal text-[#687a73]">{config.label}</p>
      <strong className="mt-2 block text-3xl font-black tracking-normal">
        {formatNumber(value)} <span className="text-base font-extrabold text-[#687a73]">{config.unit}</span>
      </strong>
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#e8efeb]">
        <div
          className={`h-full rounded-full ${healthBarClass(health)} transition-all duration-700`}
          style={{ width: `${health}%` }}
        />
      </div>
    </button>
  );
}

function MetricIcon({ config }) {
  const Icon = config.icon;
  return (
    <div className={`grid h-12 w-12 place-items-center rounded-lg bg-gradient-to-br ${config.color} text-white shadow-sm`}>
      <Icon size={25} />
    </div>
  );
}

function SliderControl({ config, onChange, value }) {
  return (
    <label className="block rounded-lg bg-[#f6f9f7] p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-sm font-black text-[#24342e]">{config.label}</span>
        <span className="text-sm font-black text-[#61746c]">
          {formatNumber(value)} {config.unit}
        </span>
      </div>
      <input
        className="h-2 w-full cursor-pointer accent-emerald-700"
        max={config.max}
        min={config.min}
        onChange={(event) => onChange(Number(event.target.value))}
        step="1"
        type="range"
        value={value}
      />
      <p className="mt-2 text-xs font-bold text-[#73837d]">Ideal: {config.ideal}</p>
    </label>
  );
}

function ScoreRing({ value }) {
  const safeValue = clamp(Number(value) || 0, 0, 100);
  const color = safeValue > 70 ? "#10b981" : safeValue > 50 ? "#f59e0b" : "#f43f5e";
  return (
    <div className="flex items-center gap-5">
      <div
        className="grid h-36 w-36 place-items-center rounded-full transition-all duration-700"
        style={{ background: `conic-gradient(${color} ${safeValue * 3.6}deg, rgba(255,255,255,0.14) 0deg)` }}
        aria-label={`Study score ${safeValue} percent`}
      >
        <div className="grid h-24 w-24 place-items-center rounded-full bg-[#111916] text-center">
          <span className="text-2xl font-black">{Math.round(safeValue)}%</span>
        </div>
      </div>
      <div className="hidden sm:block">
        <p className="text-sm font-bold text-white/50">Room status</p>
        <p className="mt-2 text-lg font-black">{safeValue > 70 ? "Good for study" : "Needs improvement"}</p>
      </div>
    </div>
  );
}

function LineChart({ records }) {
  const { linePoints, areaPoints } = useMemo(() => {
    if (!records.length) return { linePoints: "", areaPoints: "" };

    const points = records.map((record, index) => {
      const x = records.length === 1 ? 0 : (index / (records.length - 1)) * 100;
      const score = clamp(Number(record.study_score) || 0, 0, 100);
      const y = 100 - score;
      return `${x},${y}`;
    });

    return {
      linePoints: points.join(" "),
      areaPoints: `0,100 ${points.join(" ")} 100,100`,
    };
  }, [records]);

  if (!records.length) {
    return <div className="grid h-72 place-items-center rounded-lg bg-[#f6f9f7] text-sm font-bold text-[#62726c]">Waiting for sensor data...</div>;
  }

  return (
    <div className="h-72 rounded-lg bg-[#f6f9f7] p-4">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Study score trend" className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id="scoreFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.36" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[25, 50, 75].map((y) => (
          <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="#dfe8e3" strokeWidth="0.7" />
        ))}
        <polygon points={areaPoints} fill="url(#scoreFill)" />
        <polyline
          points={linePoints}
          fill="none"
          stroke="#059669"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

function getRoomActions(latest) {
  if (!latest) return ["Connect the ESP8266 stream to start live room actions."];

  const items = [];
  if (Number(latest.temperature) > 27) items.push("Cool the room closer to 20-25 °C before a long study session.");
  if (Number(latest.temperature) < 18) items.push("Warm the room slightly to reduce discomfort.");
  if (Number(latest.noise) > 55) items.push("Noise index is high. Reduce nearby sound or calibrate the microphone to dB(A).");
  if (Number(latest.light) < 350) items.push("Light index is low. Increase desk lighting and calibrate to lux if possible.");
  if (Number(latest.light) > 850) items.push("Light index is very high. Check for glare or direct light near the desk.");
  if (Number(latest.air_quality) > 300) items.push("Air-quality index is rising. Ventilate the room and let the MQ135 warm up properly.");

  if (!items.length) {
    items.push("Conditions are suitable for study.");
    items.push("Start a focus session while the room is stable.");
  }

  return items.slice(0, 3);
}

function calculateSimulatedScore(values) {
  const temp = metricConfig.temperature.score(values.temperature);
  const noise = metricConfig.noise.score(values.noise);
  const light = metricConfig.light.score(values.light);
  const air = metricConfig.air_quality.score(values.air_quality);
  let score = temp * 0.3 + noise * 0.25 + light * 0.2 + air * 0.25;

  if (values.temperature > 28) score -= (values.temperature - 28) * 3;
  if (values.temperature > 28 && values.noise > 50) score -= 6;
  if (values.temperature > 28 && values.light < 350) score -= 5;
  if (values.temperature > 28 && values.air_quality > 240) score -= 5;

  return clamp(score, 0, 100);
}

function healthBarClass(value) {
  if (value >= 75) return "bg-gradient-to-r from-emerald-500 to-teal-400";
  if (value >= 50) return "bg-gradient-to-r from-amber-400 to-yellow-300";
  return "bg-gradient-to-r from-rose-500 to-orange-400";
}

function rangeScore(value, idealMin, idealMax, min, max) {
  if (value >= idealMin && value <= idealMax) return 100;
  if (value < idealMin) return clamp(((value - min) / (idealMin - min)) * 100, 0, 100);
  return clamp(((max - value) / (max - idealMax)) * 100, 0, 100);
}

function reverseRangeScore(value, good, bad) {
  if (value <= good) return 100;
  return clamp(((bad - value) / (bad - good)) * 100, 0, 100);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function formatNumber(value) {
  if (value === undefined || value === null) return "--";
  return Number(value).toFixed(1);
}

function formatTimer(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

createRoot(document.getElementById("root")).render(<App />);
