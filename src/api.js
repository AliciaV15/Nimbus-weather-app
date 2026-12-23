const API_KEY = import.meta.env.VITE_OWM_KEY;
const BASE_URL = "https://api.openweathermap.org";

// Custom error with a `code` so the UI can show the right message
export class WeatherError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "WeatherError";
    this.code = code;
  }
}

// Generic request: builds the URL, calls fetch and translates failures
async function request(path, params = {}) {
  const url = new URL(path, BASE_URL);
  url.search = new URLSearchParams({ ...params, appid: API_KEY });

  let res;
  try {
    res = await fetch(url);
  } catch {
    // fetch only rejects when there is no network
    throw new WeatherError(
      "NETWORK",
      "No internet connection. Check your network and try again.",
    );
  }

  if (res.status === 401) {
    throw new WeatherError(
      "INVALID_KEY",
      "Invalid or not yet activated API key.",
    );
  }
  if (res.status === 429) {
    throw new WeatherError(
      "RATE_LIMIT",
      "Too many requests. Wait a minute and try again.",
    );
  }
  if (!res.ok) {
    throw new WeatherError(
      "SERVER",
      "The weather service failed. Try again later.",
    );
  }

  return res.json();
}

// ---------- Places ----------
const toLocation = ({ name, state, country, lat, lon }) => ({
  name,
  state,
  country,
  lat,
  lon,
});

// "Portland, Oregon, US"
export const formatPlace = ({ name, state, country }) =>
  [name, state, country].filter(Boolean).join(", ");

// Autocomplete: up to 5 different matches for what the user is typing
export async function searchCities(query, limit = 5) {
  const q = query.trim();
  if (q.length < 2) return [];

  const results = await request("/geo/1.0/direct", { q, limit });
  const seen = new Set();
  return results.map(toLocation).filter((loc) => {
    const key = formatPlace(loc);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Plain text search (user pressed Enter without choosing a suggestion)
export async function getCoordinates(city) {
  const query = city.trim();
  if (!query) {
    throw new WeatherError("EMPTY", "Type a city name.");
  }

  const results = await request("/geo/1.0/direct", { q: query, limit: 1 });
  if (results.length === 0) {
    throw new WeatherError(
      "NOT_FOUND",
      `We couldn't find "${query}". Check the spelling.`,
    );
  }
  return toLocation(results[0]);
}

// Coordinates -> place name (for the "use my location" button)
export async function reverseGeocode(lat, lon) {
  const results = await request("/geo/1.0/reverse", { lat, lon, limit: 1 });
  return results.length > 0
    ? toLocation(results[0])
    : { name: "My location", country: "", lat, lon };
}

// ---------- Weather (raw metric values, the UI converts and rounds) ----------
export async function getCurrentWeather(lat, lon) {
  const data = await request("/data/2.5/weather", {
    lat,
    lon,
    units: "metric",
  });

  return {
    temp: data.main.temp,
    feelsLike: data.main.feels_like,
    tempMax: data.main.temp_max,
    tempMin: data.main.temp_min,
    humidity: data.main.humidity,
    pressure: data.main.pressure,
    windMs: data.wind.speed, // m/s
    windDeg: data.wind.deg ?? 0,
    visibility: data.visibility ?? 10000, // meters
    clouds: data.clouds.all, // %
    sunrise: data.sys.sunrise,
    sunset: data.sys.sunset,
    main: data.weather[0].main, // Clear, Clouds, Rain...
    description: data.weather[0].description,
    icon: data.weather[0].icon, // e.g. "10d" (the last letter is day/night)
    dt: data.dt,
    timezone: data.timezone, // offset in seconds from UTC
  };
}

// 3-hour blocks -> next 24 hours + 5 daily summaries
export async function getForecast(lat, lon) {
  const data = await request("/data/2.5/forecast", {
    lat,
    lon,
    units: "metric",
  });
  const offset = data.city.timezone;
  const localDate = (dt) =>
    new Date((dt + offset) * 1000).toISOString().slice(0, 10);
  const localHour = (dt) => new Date((dt + offset) * 1000).getUTCHours();

  const hourly = data.list.slice(0, 8).map((item) => ({
    dt: item.dt,
    temp: item.main.temp,
    pop: item.pop ?? 0, // probability of precipitation, 0 to 1
    main: item.weather[0].main,
    icon: item.weather[0].icon,
  }));

  // Every 3-hour block (40 in total = 5 days), used by the time-travel slider
  const timeline = data.list.map((item) => ({
    dt: item.dt,
    temp: item.main.temp,
    feelsLike: item.main.feels_like,
    humidity: item.main.humidity,
    pressure: item.main.pressure,
    windMs: item.wind.speed,
    windDeg: item.wind.deg ?? 0,
    visibility: item.visibility ?? 10000,
    clouds: item.clouds.all,
    pop: item.pop ?? 0, // probability of precipitation, 0 to 1
    main: item.weather[0].main,
    description: item.weather[0].description,
    icon: item.weather[0].icon,
  }));

  const byDay = {};
  for (const item of data.list) {
    (byDay[localDate(item.dt)] ||= []).push(item);
  }

  const todayKey = localDate(Date.now() / 1000);

  const daily = Object.entries(byDay)
    .filter(([date]) => date !== todayKey) // the cards start tomorrow
    .slice(0, 5)
    .map(([date, items]) => {
      // Icon: the block closest to noon represents the day
      const noon = items.reduce((best, it) =>
        Math.abs(localHour(it.dt) - 12) < Math.abs(localHour(best.dt) - 12)
          ? it
          : best,
      );

      return {
        date,
        tempMax: Math.max(...items.map((i) => i.main.temp_max)),
        tempMin: Math.min(...items.map((i) => i.main.temp_min)),
        main: noon.weather[0].main,
        icon: noon.weather[0].icon,
      };
    });

  return { daily, hourly, timeline };
}

// Air quality index: 1 (good) to 5 (very poor). Optional: never breaks the app
export async function getAirQuality(lat, lon) {
  try {
    const data = await request("/data/2.5/air_pollution", { lat, lon });
    return data.list[0].main.aqi;
  } catch {
    return null;
  }
}

// ---------- Everything in one call ----------
export async function getWeatherByLocation(location) {
  const [current, forecast, aqi] = await Promise.all([
    getCurrentWeather(location.lat, location.lon),
    getForecast(location.lat, location.lon),
    getAirQuality(location.lat, location.lon),
  ]);
  return {
    location,
    current,
    daily: forecast.daily,
    hourly: forecast.hourly,
    timeline: forecast.timeline,
    aqi,
  };
}

export async function getWeatherByCity(city) {
  const location = await getCoordinates(city);
  return getWeatherByLocation(location);
}
