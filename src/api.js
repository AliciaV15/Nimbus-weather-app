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
    throw new WeatherError("NETWORK", "No internet connection. Check your network and try again.");
  }

  if (res.status === 401) {
    throw new WeatherError("INVALID_KEY", "Invalid or not yet activated API key.");
  }
  if (res.status === 429) {
    throw new WeatherError("RATE_LIMIT", "Too many requests. Wait a minute and try again.");
  }
  if (!res.ok) {
    throw new WeatherError("SERVER", "The weather service failed. Try again later.");
  }

  return res.json();
}

// 1) City name -> coordinates
export async function getCoordinates(city) {
  const query = city.trim();
  if (!query) {
    throw new WeatherError("EMPTY", "Type a city name.");
  }

  const results = await request("/geo/1.0/direct", { q: query, limit: 1 });
  if (results.length === 0) {
    throw new WeatherError("NOT_FOUND", `We couldn't find "${query}". Check the spelling.`);
  }

  const { name, country, lat, lon } = results[0];
  return { name, country, lat, lon };
}

// 2) Current weather (only the fields the UI needs)
export async function getCurrentWeather(lat, lon) {
  const data = await request("/data/2.5/weather", { lat, lon, units: "metric" });

  return {
    temp: Math.round(data.main.temp),
    tempMax: Math.round(data.main.temp_max),
    tempMin: Math.round(data.main.temp_min),
    humidity: data.main.humidity,
    pressure: data.main.pressure,
    windKmh: Math.round(data.wind.speed * 3.6), // m/s -> km/h
    main: data.weather[0].main, // Clear, Clouds, Rain...
    description: data.weather[0].description,
    icon: data.weather[0].icon, // e.g. "10d" (the last letter is day/night)
    dt: data.dt,
    timezone: data.timezone, // offset in seconds from UTC
  };
}

// 3) 5-day forecast: the API returns 3-hour blocks, so we group them by day
export async function getForecast(lat, lon) {
  const data = await request("/data/2.5/forecast", { lat, lon, units: "metric" });
  const offset = data.city.timezone;

  const byDay = {};
  for (const item of data.list) {
    // Local date of the city, as "YYYY-MM-DD"
    const date = new Date((item.dt + offset) * 1000).toISOString().slice(0, 10);
    (byDay[date] ||= []).push(item);
  }

  const todayKey = new Date((Date.now() / 1000 + offset) * 1000).toISOString().slice(0, 10);

  return Object.entries(byDay)
    .filter(([date]) => date !== todayKey) // the cards start tomorrow
    .slice(0, 5)
    .map(([date, items]) => {
      // Icon: the block closest to noon represents the day
      const noon = items.reduce((best, it) => {
        const hour = new Date((it.dt + offset) * 1000).getUTCHours();
        const bestHour = new Date((best.dt + offset) * 1000).getUTCHours();
        return Math.abs(hour - 12) < Math.abs(bestHour - 12) ? it : best;
      });

      return {
        date,
        dt: noon.dt,
        tempMax: Math.round(Math.max(...items.map((i) => i.main.temp_max))),
        tempMin: Math.round(Math.min(...items.map((i) => i.main.temp_min))),
        main: noon.weather[0].main,
        icon: noon.weather[0].icon,
      };
    });
}

// Everything in one call: what the UI will use
export async function getWeatherByCity(city) {
  const location = await getCoordinates(city);
  const [current, forecast] = await Promise.all([
    getCurrentWeather(location.lat, location.lon),
    getForecast(location.lat, location.lon),
  ]);
  return { location, current, forecast };
}