// Golf Buddy — weather.
// Hourly forecast from Open-Meteo (free, no account), summarised for daylight practice hours (8am–8pm),
// then checked against your limits. Pure helpers are Node-testable; fetching only runs in the browser.
(function (root) {
  const DAY_FROM = 8, DAY_TO = 19;          // practice hours, local time
  const THUNDER = [95, 96, 99];             // WMO weather codes for thunderstorms
  const SNOW = [71, 73, 75, 77, 85, 86];

  // Hourly arrays → one summary per date.
  function summarise(raw) {
    const h = raw && raw.hourly;
    if (!h || !Array.isArray(h.time)) return {};
    const out = {};
    h.time.forEach((t, i) => {
      const date = t.slice(0, 10), hour = Number(t.slice(11, 13));
      const d = out[date] || (out[date] = { date, wind: 0, gust: 0, rain: 0, prob: 0, tMin: null, tMax: null, morning: null, thunder: false, snow: false, code: 0, hours: {} });
      d.hours[hour] = { wind: Math.round(h.wind_speed_10m[i] || 0), temp: h.temperature_2m[i] };
      const temp = h.temperature_2m[i];
      if (temp != null) { d.tMin = d.tMin == null ? temp : Math.min(d.tMin, temp); d.tMax = d.tMax == null ? temp : Math.max(d.tMax, temp); }
      if (hour >= 8 && hour <= 10 && temp != null) d.morning = d.morning == null ? temp : Math.min(d.morning, temp);
      if (hour < DAY_FROM || hour > DAY_TO) return;
      d.wind = Math.max(d.wind, h.wind_speed_10m[i] || 0);
      d.gust = Math.max(d.gust, h.wind_gusts_10m[i] || 0);
      d.rain += h.precipitation[i] || 0;
      d.prob = Math.max(d.prob, h.precipitation_probability ? (h.precipitation_probability[i] || 0) : 0);
      const code = h.weather_code[i] || 0;
      if (THUNDER.includes(code)) d.thunder = true;
      if (SNOW.includes(code)) d.snow = true;
      d.code = Math.max(d.code, code);
    });
    for (const d of Object.values(out)) { d.rain = Math.round(d.rain * 10) / 10; d.wind = Math.round(d.wind); d.gust = Math.round(d.gust); }
    return out;
  }

  // Is outdoor practice worth it? "swap" = offer indoor work; "wind" = go, but practise flighting it down; "ok" = fine.
  function judge(day, limits, practiceWind) {
    if (!day) return null;
    const L = limits, why = [];
    if (day.thunder) why.push("Thunderstorms forecast: lightning risk on open ground");
    if (day.snow) why.push("Snow forecast");
    if (day.morning != null && day.morning <= L.frost) why.push(`Frost likely (${Math.round(day.morning)}°C in the morning)`);
    if (day.rain >= L.rain && day.prob >= 50) why.push(`About ${day.rain} mm of rain in the day`);
    if (day.wind >= L.wind) why.push(`Wind up to ${day.wind} km/h`);
    else if (day.gust >= L.gust) why.push(`Gusts up to ${day.gust} km/h`);
    if (why.length) return { level: "swap", why, safety: day.thunder };
    if (day.wind >= practiceWind) return { level: "wind", why: [`Breezy, up to ${day.wind} km/h: a chance to practise flighting it down`] };
    return { level: "ok", why: [] };
  }

  function short(day) {
    if (!day) return "";
    const t = day.tMax != null ? `${Math.round(day.tMax)}°` : "";
    return `${t}${day.rain >= 1 ? `, ${day.rain} mm` : ""}${day.wind >= 20 ? `, ${day.wind} km/h` : ""}`;
  }

  // ---- browser: fetch with a 1-hour cache ----
  const KEY = "golfbuddy.wx";
  function cached() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  async function load(place, force) {
    const c = cached();
    const same = c && c.lat === place.lat && c.lon === place.lon;
    if (!force && same && Date.now() - c.at < 60 * 60000) return c.days;
    const q = new URLSearchParams({ latitude: place.lat, longitude: place.lon, timezone: "Europe/Dublin", forecast_days: 8,
      hourly: "temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m" });
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { credentials: "omit", cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const days = summarise(await r.json());
      try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), lat: place.lat, lon: place.lon, days })); } catch (e) { /* storage full: skip cache */ }
      return days;
    } catch (e) {
      return same ? c.days : null;          // offline: last forecast for this place, if any
    }
  }
  async function findPlace(name) {
    const q = new URLSearchParams({ name, count: 5, language: "en", format: "json" });
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${q}`, { credentials: "omit" });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    return (j.results || []).map(x => ({ name: [x.name, x.admin1, x.country_code].filter(Boolean).join(", "), lat: Math.round(x.latitude * 1000) / 1000, lon: Math.round(x.longitude * 1000) / 1000 }));
  }

  const api = { summarise, judge, short, load, findPlace, cached };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GBWeather = api;
})(typeof window !== "undefined" ? window : globalThis);
