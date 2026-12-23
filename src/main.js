import "./style.css";
import {
  WeatherError,
  formatPlace,
  getCurrentWeather,
  getWeatherByCity,
  getWeatherByLocation,
  reverseGeocode,
  searchCities,
} from "./api.js";
import { applyTheme } from "./theme.js";
import * as ui from "./ui.js";

const RECENT_KEY = "nimbus:recent";
const UNIT_KEY = "nimbus:unit";
const MAX_STORED = 4;
const MAX_SHOWN = 3;
const CACHE_MS = 10 * 60 * 1000;
const DEFAULT_CITY = "London";

const input = document.getElementById("city-input");

// ---------- State ----------
let unit = localStorage.getItem(UNIT_KEY) === "F" ? "F" : "C";
let currentData = null; // last weather shown (so changing units doesn't need a new request)
let lastRequest = 0;
const recentWeather = new Map(); // place label -> { weather, at }

// ---------- Recent searches (localStorage) ----------
function loadRecent() {
  try {
    const items = JSON.parse(localStorage.getItem(RECENT_KEY)) ?? [];
    return items.filter((item) => typeof item.lat === "number"); // drops entries saved by the first version
  } catch {
    return [];
  }
}

function saveRecent(location) {
  const label = formatPlace(location);
  const items = [location, ...loadRecent().filter((item) => formatPlace(item) !== label)].slice(0, MAX_STORED);
  localStorage.setItem(RECENT_KEY, JSON.stringify(items));
}

// Shows the other cities (not the one on screen) with their live temperature
function refreshRecent() {
  const currentLabel = currentData ? formatPlace(currentData.location) : "";
  const shown = loadRecent()
    .filter((location) => formatPlace(location) !== currentLabel)
    .slice(0, MAX_SHOWN);

  const view = () =>
    shown.map((location) => ({ location, weather: recentWeather.get(formatPlace(location))?.weather }));

  ui.renderRecent(view(), unit, loadLocation);

  for (const location of shown) {
    const label = formatPlace(location);
    const cached = recentWeather.get(label);
    if (cached && Date.now() - cached.at < CACHE_MS) continue;

    getCurrentWeather(location.lat, location.lon)
      .then((weather) => {
        recentWeather.set(label, { weather, at: Date.now() });
        ui.renderRecent(view(), unit, loadLocation);
      })
      .catch(() => {}); // a failed card just keeps showing "Loading…"
  }
}

// ---------- Loading weather ----------
async function run(task) {
  const requestId = ++lastRequest; // ignore outdated responses if the user acts again quickly
  ui.showLoading();

  try {
    const data = await task();
    if (requestId !== lastRequest) return;

    currentData = data;
    ui.renderWeather(data, unit);
    applyTheme(data.current);
    saveRecent(data.location);
    refreshRecent();
    ui.showContent();
  } catch (error) {
    if (requestId !== lastRequest) return;
    ui.showError(error instanceof WeatherError ? error.message : "Something went wrong. Please try again.");
  }
}

const searchText = (city) => run(() => getWeatherByCity(city));
const loadLocation = (location) => run(() => getWeatherByLocation(location));

// ---------- Suggestions (autocomplete) ----------
let suggestions = [];
let active = -1;
let suggestRequest = 0;
let debounceTimer;

function closeSuggestions() {
  clearTimeout(debounceTimer);
  suggestRequest++; // cancels any pending response
  suggestions = [];
  active = -1;
  ui.hideSuggestions();
}

function pick(location) {
  input.value = formatPlace(location);
  closeSuggestions();
  loadLocation(location);
}

input.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  const query = input.value.trim();
  if (query.length < 2) return closeSuggestions();

  debounceTimer = setTimeout(async () => {
    const requestId = ++suggestRequest;
    try {
      const list = await searchCities(query);
      if (requestId !== suggestRequest) return;
      suggestions = list;
      active = -1;
      ui.renderSuggestions(list);
    } catch {
      closeSuggestions(); // suggestions are optional: stay quiet on errors
    }
  }, 300);
});

input.addEventListener("keydown", (event) => {
  const isOpen = suggestions.length > 0;

  if (event.key === "ArrowDown" && isOpen) {
    event.preventDefault();
    active = (active + 1) % suggestions.length;
    ui.setActiveSuggestion(active);
  } else if (event.key === "ArrowUp" && isOpen) {
    event.preventDefault();
    active = (active - 1 + suggestions.length) % suggestions.length;
    ui.setActiveSuggestion(active);
  } else if (event.key === "Escape") {
    closeSuggestions();
  }
});

input.addEventListener("blur", closeSuggestions);

// mousedown (not click) so the input doesn't lose focus before we read the choice
document.getElementById("suggestions").addEventListener("mousedown", (event) => {
  const item = event.target.closest("li[data-index]");
  if (!item) return;
  event.preventDefault();
  pick(suggestions[Number(item.dataset.index)]);
});

document.getElementById("search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (active >= 0) return pick(suggestions[active]);

  const text = input.value;
  closeSuggestions();
  searchText(text);
});

// ---------- Units (°C / °F) ----------
document.querySelector(".units").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-unit]");
  if (!button || button.dataset.unit === unit) return;

  unit = button.dataset.unit;
  localStorage.setItem(UNIT_KEY, unit);
  ui.setUnitButtons(unit);

  if (currentData) {
    ui.renderWeather(currentData, unit);
    refreshRecent();
  }
});

// ---------- Use my location ----------
document.getElementById("locate-btn").addEventListener("click", () => {
  if (!navigator.geolocation) {
    ui.showError("Your browser doesn't support geolocation.");
    return;
  }

  ui.showLoading();
  navigator.geolocation.getCurrentPosition(
    ({ coords }) =>
      run(async () => getWeatherByLocation(await reverseGeocode(coords.latitude, coords.longitude))),
    () => ui.showError("Couldn't get your location. Check the browser permission and try again."),
    { timeout: 10000 }
  );
});

// ---------- Init ----------
ui.setUnitButtons(unit);
const stored = loadRecent();
if (stored.length > 0) {
  loadLocation(stored[0]);
} else {
  searchText(DEFAULT_CITY);
}