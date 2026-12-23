import { setFx } from "./fx.js";

// Each palette defines the CSS variables used by the body background
const PALETTES = {
  clearDay:   { top: "#0b5cad", bottom: "#2f93dc", sky: "#6cc3f5", glow: "rgba(255, 214, 120, 0.35)" },
  clearNight: { top: "#050a1f", bottom: "#101a45", sky: "#2b2f7a", glow: "rgba(120, 90, 220, 0.35)" },
  goldenHour: { top: "#2b1a4a", bottom: "#c9573a", sky: "#ff9a5a", glow: "rgba(255, 170, 80, 0.50)" },
  clouds:     { top: "#37424e", bottom: "#5f7081", sky: "#8fa1b3", glow: "rgba(255, 255, 255, 0.20)" },
  rain:       { top: "#1f2d3d", bottom: "#35566f", sky: "#4f7a97", glow: "rgba(111, 211, 232, 0.25)" },
  storm:      { top: "#15101f", bottom: "#2d2347", sky: "#5b3f8f", glow: "rgba(190, 120, 255, 0.35)" },
  snow:       { top: "#3f5d78", bottom: "#6f8ea9", sky: "#bcd3e8", glow: "rgba(255, 255, 255, 0.35)" },
  fog:        { top: "#4a4d52", bottom: "#787d82", sky: "#aeb3b8", glow: "rgba(255, 240, 210, 0.25)" },
  night:      { top: "#0a0f18", bottom: "#1b2838", sky: "#2f4560", glow: "rgba(80, 110, 170, 0.30)" },
};

const FOG_GROUP = ["Mist", "Smoke", "Haze", "Dust", "Fog", "Sand", "Ash", "Squall", "Tornado"];

// OpenWeatherMap "main" -> animation kind
function pickKind(main) {
  if (main === "Thunderstorm") return "storm";
  if (main === "Rain" || main === "Drizzle") return "rain";
  if (main === "Snow") return "snow";
  if (main === "Clear") return "clear";
  if (main === "Clouds") return "clouds";
  if (FOG_GROUP.includes(main)) return "fog";
  return "clouds";
}

// Within 45 minutes of sunrise or sunset (compares time of day, so it also works for future days)
function isGoldenHour({ dt, sunrise, sunset }) {
  const margin = 45 * 60;
  const gap = (a, b) => {
    const diff = Math.abs(a - b) % 86400;
    return Math.min(diff, 86400 - diff);
  };
  return gap(dt, sunrise) < margin || gap(dt, sunset) < margin;
}

function pickPalette(kind, isNight, current) {
  if (kind === "storm") return PALETTES.storm;
  if ((kind === "clear" || kind === "clouds") && isGoldenHour(current)) return PALETTES.goldenHour;
  if (kind === "clear") return isNight ? PALETTES.clearNight : PALETTES.clearDay;
  if (isNight) return PALETTES.night;
  return PALETTES[kind];
}

export function applyTheme(current) {
  const kind = pickKind(current.main);
  const isNight = current.icon.endsWith("n"); // icons end in "d" (day) or "n" (night)
  const palette = pickPalette(kind, isNight, current);

  const root = document.documentElement;
  for (const [name, value] of Object.entries(palette)) {
    root.style.setProperty(`--${name}`, value);
  }
  setFx(kind, isNight);
}