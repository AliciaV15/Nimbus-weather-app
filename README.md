

<p align="center">
  Real-time weather and climate telemetry for any city in the world, with animated skies that follow the forecast.
</p>

<p align="center">
  <a href="https://YOUR-APP.vercel.app"><strong>Live demo</strong></a>
</p>

<p align="center">
  <img src="docs/screenshot.png" alt="Nimbus dashboard showing current weather, next 24 hours and 5-day forecast" width="900" />
</p>

## Features

- **City search with suggestions**: type two letters and get matching cities (keyboard and screen-reader friendly).
- **Current conditions**: temperature, high/low, condition with dynamic icons, humidity, wind speed and direction, pressure, visibility, feels like, cloud cover, sunrise and sunset.
- **Air quality** index with a color scale.
- **Next 24 hours** and **5-day forecast**, with a temperature curve and chance of rain.
- **Time travel slider**: scrub through the next 5 days and watch the data and the sky change.
- **Daily advice**: umbrella, clothing and best time to go out, calculated from the forecast.
- **Animated backgrounds** that adapt to the weather and time of day: sun, moon and stars, drifting clouds, rain, thunderstorms with lightning, snow, fog and golden hour.
- **°C / °F** toggle, **use my location** button, and **recently searched** cities with live temperature.
- Loading spinner and clear error messages (unknown city, no connection, invalid key, rate limit).
- Responsive layout and `prefers-reduced-motion` support.

## Tech stack

- **JavaScript (ES modules)**, no framework: `fetch` with `async/await` and `try/catch`
- **Vite** for development and build
- **CSS**: Grid, Flexbox, custom properties, `@property` transitions
- **Canvas API** for the weather animations
- **OpenWeatherMap** APIs: Geocoding, Current Weather, 5 day / 3 hour Forecast, Air Pollution
- `localStorage` for recent searches and the unit preference
- Deployed on **Vercel**

## Getting started

You need [Node.js](https://nodejs.org) 18 or newer and a free [OpenWeatherMap API key](https://openweathermap.org/api) (it can take a couple of hours to activate).

```bash
git clone https://github.com/AliciaV15/nimbus.git
cd nimbus
npm install
```

Create a `.env` file in the project root (see `.env.example`):

```
VITE_OWM_KEY=your_api_key_here
```

Then run:

```bash
npm run dev      # development server at http://localhost:5173
npm run build    # production build in /dist
```

> The key is read in the browser, so it is visible to anyone who inspects the page. That is fine for a free-tier key in a learning project; for production, proxy the requests through a serverless function.

## Project structure

```
src/
  api.js      # fetch functions, error handling, data normalization
  advice.js   # rules for the daily advice
  fx.js       # canvas weather animations
  theme.js    # background palette and animation for each weather type
  ui.js       # DOM rendering
  main.js     # app state, search, suggestions, time travel
  style.css
```

## Highlights

- The forecast API returns 40 blocks of 3 hours. They are grouped into daily highs and lows using each city's own time zone.
- Autocomplete is debounced and ignores outdated responses, so a slow request can never overwrite a newer one.
- The sky palette fades smoothly with registered CSS custom properties, and the animation only rebuilds when the weather type changes.

## Credits

Weather data by [OpenWeatherMap](https://openweathermap.org). Typeface: [Manrope](https://fonts.google.com/specimen/Manrope).