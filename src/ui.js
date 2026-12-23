import { formatPlace } from "./api.js";

const $ = (id) => document.getElementById(id);

const iconUrl = (code, size = "") => `https://openweathermap.org/img/wn/${code}${size}.png`;
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// ---------- Unit conversion (the API always gives metric) ----------
const temp = (celsius, unit) => Math.round(unit === "F" ? (celsius * 9) / 5 + 32 : celsius);
const wind = (ms, unit) => Math.round(unit === "F" ? ms * 2.23694 : ms * 3.6);
const visibility = (meters, unit) => Number((unit === "F" ? meters * 0.000621371 : meters / 1000).toFixed(1));

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const compass = (deg) => COMPASS[Math.round(deg / 45) % 8];

const AQI_LABELS = ["Good", "Fair", "Moderate", "Poor", "Very poor"];

// ---------- Local time helpers ("dt" is UTC; adding the city's offset and reading it as UTC) ----------
const local = (dt, timezone) => new Date((dt + timezone) * 1000);
const formatTime = (dt, timezone) =>
  local(dt, timezone).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const formatDate = (dt, timezone) =>
  local(dt, timezone).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const weekday = (dateKey) =>
  new Date(`${dateKey}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });

// ---------- Screen states ----------
export function showLoading() {
  $("loader").hidden = false;
  $("error").hidden = true;
  $("content").hidden = true;
}

export function showContent() {
  $("loader").hidden = true;
  $("error").hidden = true;
  $("content").hidden = false;
}

export function showError(message) {
  $("loader").hidden = true;
  $("content").hidden = true;
  $("error").textContent = message;
  $("error").hidden = false;
}

export function setUnitButtons(unit) {
  document.querySelectorAll(".units button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.unit === unit));
  });
}

// ---------- Main rendering ----------
export function renderWeather({ location, current, daily, hourly, aqi }, unit) {
  const tz = current.timezone;

  $("city-name").textContent = formatPlace(location);
  $("date").textContent = formatDate(current.dt, tz);

  $("temp").textContent = `${temp(current.temp, unit)}°`;
  $("temp-max").textContent = `H\u00A0\u00A0${temp(current.tempMax, unit)}°`;
  $("temp-min").textContent = `L\u00A0\u00A0${temp(current.tempMin, unit)}°`;

  const icon = $("icon");
  icon.src = iconUrl(current.icon, "@2x");
  icon.alt = current.description;
  $("description").textContent = capitalize(current.description);

  $("humidity").textContent = current.humidity;
  $("wind").textContent = wind(current.windMs, unit);
  $("wind-unit").textContent = unit === "F" ? "mph" : "km/h";
  $("wind-dir").textContent = compass(current.windDeg);
  $("pressure").textContent = current.pressure;
  $("visibility").textContent = visibility(current.visibility, unit);
  $("visibility-unit").textContent = unit === "F" ? "mi" : "km";
  $("feels-like").textContent = temp(current.feelsLike, unit);
  $("clouds").textContent = current.clouds;
  $("sunrise").textContent = formatTime(current.sunrise, tz);
  $("sunset").textContent = formatTime(current.sunset, tz);
  $("updated").textContent = `Updated ${formatTime(current.dt, tz)} · Data from OpenWeatherMap`;

  renderAirQuality(aqi);
  renderHourly(hourly, tz, unit);
  renderForecast(daily, unit);
}

function renderAirQuality(aqi) {
  $("aqi-card").hidden = aqi === null;
  if (aqi === null) return;
  $("aqi-label").textContent = AQI_LABELS[aqi - 1];
  $("aqi-marker").style.left = `${((aqi - 1) / 4) * 100}%`;
}

function renderHourly(hours, timezone, unit) {
  $("hourly-list").innerHTML = hours
    .map(
      (hour) => `
      <li class="hour">
        <p class="hour__time">${formatTime(hour.dt, timezone)}</p>
        <img src="${iconUrl(hour.icon)}" alt="${hour.main}" width="44" height="44" />
        <p class="hour__temp">${temp(hour.temp, unit)}°</p>
        <p class="hour__pop">${Math.round(hour.pop * 100)}%</p>
      </li>`
    )
    .join("");
}

function renderForecast(days, unit) {
  $("forecast-list").innerHTML = days
    .map(
      (day, index) => `
      <li class="day ${index === 0 ? "day--active" : ""}">
        <p class="day__name">${weekday(day.date)}</p>
        <img src="${iconUrl(day.icon)}" alt="${day.main}" width="50" height="50" />
        <div class="day__space"></div>
        <p class="day__temp">${temp(day.tempMax, unit)}°<small>${temp(day.tempMin, unit)}°</small></p>
      </li>`
    )
    .join("");

  renderWave(days);
}

// Smooth line through the daily highs, with a dot on each day
function renderWave(days) {
  const count = days.length;
  const highs = days.map((day) => day.tempMax);
  const min = Math.min(...highs);
  const span = Math.max(...highs) - min || 1;

  const points = days.map((day, i) => ({
    x: ((i + 0.5) / count) * 100,
    y: 85 - ((day.tempMax - min) / span) * 70, // hotter = higher
  }));

  let path = `M0,${points[0].y} L${points[0].x},${points[0].y}`;
  for (let i = 1; i < count; i++) {
    const prev = points[i - 1];
    const next = points[i];
    const mid = (prev.x + next.x) / 2;
    path += ` C${mid},${prev.y} ${mid},${next.y} ${next.x},${next.y}`;
  }
  path += ` L100,${points[count - 1].y}`;

  $("wave-path").setAttribute("d", path);
  $("wave-dots").innerHTML = points
    .map((p, i) => `<span class="wave__dot ${i === 0 ? "wave__dot--active" : ""}" style="left:${p.x}%;top:${p.y}%"></span>`)
    .join("");
}

// ---------- Recently searched (cards with live temperature) ----------
export function renderRecent(items, unit, onSelect) {
  $("recent").hidden = items.length === 0;

  const cards = items.map(({ location, weather }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "rcard";
    button.addEventListener("click", () => onSelect(location));

    const top = document.createElement("div");
    top.className = "rcard__top";

    const tempEl = document.createElement("span");
    tempEl.className = "rcard__temp";
    tempEl.textContent = weather ? `${temp(weather.temp, unit)}°` : "–";
    top.append(tempEl);

    if (weather) {
      const img = document.createElement("img");
      img.src = iconUrl(weather.icon);
      img.alt = "";
      img.width = 40;
      img.height = 40;
      top.append(img);
    }

    const city = document.createElement("span");
    city.className = "rcard__city";
    city.textContent = formatPlace(location);

    const desc = document.createElement("span");
    desc.className = "label";
    desc.textContent = weather ? capitalize(weather.description) : "Loading…";

    button.append(top, city, desc);
    return button;
  });

  $("recent-list").replaceChildren(...cards);
}

// ---------- Search suggestions ----------
export function renderSuggestions(items) {
  const list = $("suggestions");
  list.replaceChildren(
    ...(items.length === 0
      ? [Object.assign(document.createElement("li"), { className: "suggestions__empty", textContent: "No cities found" })]
      : items.map((location, index) => {
          const li = document.createElement("li");
          li.id = `suggestion-${index}`;
          li.setAttribute("role", "option");
          li.dataset.index = index;
          li.textContent = formatPlace(location);
          return li;
        }))
  );
  list.hidden = false;
  $("city-input").setAttribute("aria-expanded", "true");
}

export function setActiveSuggestion(index) {
  const input = $("city-input");
  document.querySelectorAll("#suggestions li[role='option']").forEach((li, i) => {
    li.setAttribute("aria-selected", String(i === index));
  });
  if (index >= 0) {
    input.setAttribute("aria-activedescendant", `suggestion-${index}`);
    $(`suggestion-${index}`)?.scrollIntoView({ block: "nearest" });
  } else {
    input.removeAttribute("aria-activedescendant");
  }
}

export function hideSuggestions() {
  $("suggestions").hidden = true;
  $("city-input").setAttribute("aria-expanded", "false");
  $("city-input").removeAttribute("aria-activedescendant");
}