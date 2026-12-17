import { getWeatherByCity } from "./api.js";

getWeatherByCity("Lisbon")
  .then(console.log)
  .catch((e) => console.error(e.code, e.message));
  