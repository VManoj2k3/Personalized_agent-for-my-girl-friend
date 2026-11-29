// Regensburg weather from Open-Meteo (free, no API key). Cached for an hour.
import { getKV, setKV } from "./db";

export type DayWeather = { date: string; max_c: number; min_c: number; rain_chance: number; summary: string };

const CODES: Record<number, string> = {
  0: "clear", 1: "mostly clear", 2: "partly cloudy", 3: "cloudy", 45: "fog", 48: "fog",
  51: "light drizzle", 53: "drizzle", 55: "heavy drizzle", 61: "light rain", 63: "rain", 65: "heavy rain",
  66: "freezing rain", 67: "freezing rain", 71: "light snow", 73: "snow", 75: "heavy snow", 77: "snow grains",
  80: "showers", 81: "showers", 82: "heavy showers", 85: "snow showers", 86: "snow showers", 95: "thunderstorm", 96: "thunderstorm", 99: "thunderstorm",
};

export async function forecast(): Promise<DayWeather[]> {
  const cached = getKV<{ at: number; days: DayWeather[] } | null>("weather_cache", null);
  if (cached && Date.now() - cached.at < 60 * 60 * 1000) return cached.days;
  const url =
    "https://api.open-meteo.com/v1/forecast?latitude=49.0134&longitude=12.1016&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=Europe%2FBerlin&forecast_days=7";
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`weather ${r.status}`);
  const d = (await r.json()).daily;
  const days: DayWeather[] = d.time.map((date: string, i: number) => ({
    date,
    max_c: Math.round(d.temperature_2m_max[i]),
    min_c: Math.round(d.temperature_2m_min[i]),
    rain_chance: d.precipitation_probability_max[i] ?? 0,
    summary: CODES[d.weather_code[i]] ?? "mixed",
  }));
  setKV("weather_cache", { at: Date.now(), days });
  return days;
}

export async function forecastFor(date: string): Promise<DayWeather | null> {
  return (await forecast()).find((d) => d.date === date) ?? null;
}
