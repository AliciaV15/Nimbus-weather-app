const WET = ["Rain", "Drizzle", "Thunderstorm"];

const hhmm = (dt, timezone) =>
  new Date((dt + timezone) * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

function clothing(feels) {
  if (feels <= 0) return { icon: "🧣", text: "Freezing: heavy coat, gloves and a hat." };
  if (feels <= 10) return { icon: "🧥", text: "Cold: wear a warm coat." };
  if (feels <= 17) return { icon: "🧥", text: "Cool: a light jacket will do." };
  if (feels <= 23) return { icon: "👕", text: "Mild: long sleeves or a light layer." };
  if (feels <= 29) return { icon: "👕", text: "Warm: light clothes are fine." };
  return { icon: "💧", text: "Hot: light clothes and plenty of water." };
}

// snap = the selected moment, upcoming = the next forecast blocks after it (max 8 = 24 h)
export function getAdvice({ snap, upcoming, aqi, timezone, unit }) {
  const temp = (c) => `${Math.round(unit === "F" ? (c * 9) / 5 + 32 : c)}°`;
  const alerts = [];
  const tips = [];

  // ----- Alerts (shown first) -----
  if (snap.main === "Thunderstorm" || upcoming.some((b) => b.main === "Thunderstorm")) {
    alerts.push({ icon: "⛈️", text: "Thunderstorm possible. Avoid open areas and stay indoors if you can." });
  }
  if (snap.main === "Snow" || upcoming.some((b) => b.main === "Snow")) {
    alerts.push({ icon: "❄️", text: "Snow expected: wear waterproof boots and warm layers." });
  }
  if (snap.windMs * 3.6 >= 40) {
    alerts.push({ icon: "💨", text: "Very strong wind: secure loose objects outside." });
  }
  if (aqi !== null && aqi >= 4) {
    alerts.push({ icon: "😷", text: "Poor air quality: avoid intense outdoor exercise." });
  }
  if (snap.visibility < 2000) {
    alerts.push({ icon: "🌫️", text: "Low visibility: take extra care if you drive." });
  }

  // ----- Rain -----
  const isWet = (b) => WET.includes(b.main);
  const nextWet = upcoming.find((b) => b.pop >= 0.5 || isWet(b));
  if (isWet(snap)) {
    tips.push({ icon: "☔", text: "It's raining: take an umbrella and waterproof shoes." });
  } else if (nextWet) {
    tips.push({
      icon: "☔",
      text: `Rain likely around ${hhmm(nextWet.dt, timezone)} (${Math.round(nextWet.pop * 100)}%). Take an umbrella.`,
    });
  } else if (upcoming.length >= 4) {
    tips.push({ icon: "☀️", text: "No rain expected in the next 24 hours." });
  }

  // ----- What to wear -----
  const outfit = clothing(snap.feelsLike);
  const coldest = Math.min(...upcoming.map((b) => b.feelsLike), snap.feelsLike);
  if (snap.feelsLike - coldest >= 6) {
    outfit.text += ` It gets colder later (down to ${temp(coldest)}): bring an extra layer.`;
  }
  tips.push(outfit);

  // ----- Best time to go out (daytime blocks only) -----
  const score = (b) =>
    b.pop * 100 + Math.abs(b.feelsLike - 21) + (b.windMs * 3.6 > 30 ? 10 : 0) + (isWet(b) ? 50 : 0);
  const daytime = upcoming.filter((b) => b.icon.endsWith("d"));
  if (daytime.length > 0) {
    const best = daytime.reduce((a, b) => (score(b) < score(a) ? b : a));
    tips.push({
      icon: "🕐",
      text: `Best time to go out: around ${hhmm(best.dt, timezone)} (${temp(best.temp)}, ${Math.round(best.pop * 100)}% rain).`,
    });
  }

  return [...alerts, ...tips].slice(0, 4);
}