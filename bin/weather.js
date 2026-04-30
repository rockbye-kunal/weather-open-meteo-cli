#!/usr/bin/env node
const readline = require("node:readline/promises");

const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const OPEN_METEO_HOSTS = new Set(["api.open-meteo.com", "geocoding-api.open-meteo.com"]);
const VERSION = "1.0.0";

const WEATHER_CODES = new Map([
  [0, "Clear sky"],
  [1, "Mainly clear"],
  [2, "Partly cloudy"],
  [3, "Overcast"],
  [45, "Fog"],
  [48, "Depositing rime fog"],
  [51, "Light drizzle"],
  [53, "Moderate drizzle"],
  [55, "Dense drizzle"],
  [56, "Light freezing drizzle"],
  [57, "Dense freezing drizzle"],
  [61, "Slight rain"],
  [63, "Moderate rain"],
  [65, "Heavy rain"],
  [66, "Light freezing rain"],
  [67, "Heavy freezing rain"],
  [71, "Slight snow fall"],
  [73, "Moderate snow fall"],
  [75, "Heavy snow fall"],
  [77, "Snow grains"],
  [80, "Slight rain showers"],
  [81, "Moderate rain showers"],
  [82, "Violent rain showers"],
  [85, "Slight snow showers"],
  [86, "Heavy snow showers"],
  [95, "Thunderstorm"],
  [96, "Thunderstorm with slight hail"],
  [99, "Thunderstorm with heavy hail"],
]);

class CliError extends Error {
  constructor(message, { code = "error", status = undefined } = {}) {
    super(message);
    this.name = "CliError";
    this.code = code;
    this.status = status;
  }
}

function printHelp() {
  console.log(`weather - no-auth Open-Meteo city weather CLI

Usage:
  weather <city>
  weather --pretty <city>
  weather --json doctor
  weather --json places search <city> [--limit 10]
  weather --json places resolve <city>
  weather --json forecast today <city>
  weather --json request get <open-meteo-url>
  weather --interactive
  weather --help

Examples:
  weather "New York"
  weather --pretty "San Francisco"
  weather --interactive
  weather --json places search Paris --limit 3
  weather --json forecast today Berlin

JSON policy:
  The default city command emits {"city","temp_c","wind_kph","condition"}.
  Discovery/read/raw commands emit stable JSON envelopes.
  Errors emit {"error":{"code","message"}} and exit nonzero.`);
}

function parseArgs(argv) {
  const options = {
    json: false,
    pretty: false,
    help: false,
    interactive: false,
    args: [],
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--json") {
      options.json = true;
    } else if (arg === "--pretty" || arg === "-p") {
      options.pretty = true;
    } else if (arg === "--interactive" || arg === "-i") {
      options.interactive = true;
    } else {
      options.args.push(arg);
    }
  }

  return options;
}

function printBanner() {
  console.error(" __        __         _   _               ");
  console.error(" \\ \\      / /__  __ _| |_| |__   ___ _ __ ");
  console.error("  \\ \\ /\\ / / _ \\/ _` | __| '_ \\ / _ \\ '__|");
  console.error("   \\ V  V /  __/ (_| | |_| | | |  __/ |   ");
  console.error("    \\_/\\_/ \\___|\\__,_|\\__|_| |_|\\___|_|   ");
  console.error("              Open-Meteo CLI               ");
}

function isInteractiveTerminal() {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

async function ask(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

async function runInteractive(options) {
  if (!isInteractiveTerminal()) {
    throw new CliError("Interactive mode requires a TTY terminal.", { code: "invalid_args" });
  }
  const city = await ask("Enter city: ");
  if (!city) {
    throw new CliError("City is required.", { code: "invalid_args" });
  }
  writeJson(await todayForecast(city), options.pretty);
}

function takeFlagValue(args, flagName, fallback) {
  const index = args.indexOf(flagName);
  if (index === -1) return fallback;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) {
    throw new CliError(`${flagName} requires a value.`, { code: "invalid_args" });
  }
  args.splice(index, 2);
  return value;
}

function cityFrom(args) {
  const city = args.join(" ").trim();
  if (!city) {
    throw new CliError("City is required.", { code: "invalid_args" });
  }
  return city;
}

function writeJson(value, pretty = false) {
  console.log(JSON.stringify(value, null, pretty ? 2 : 0));
}

function writeError(error, pretty = false) {
  const payload = {
    error: {
      code: error.code || "error",
      message: error.message || String(error),
    },
  };

  if (typeof error.status === "number") {
    payload.error.status = error.status;
  }

  console.error(JSON.stringify(payload, null, pretty ? 2 : 0));
}

async function getJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
    const text = await response.text();
    const payload = text ? JSON.parse(text) : {};

    if (!response.ok || payload.error) {
      throw new CliError(payload.reason || `HTTP ${response.status}`, {
        code: "api_error",
        status: response.status,
      });
    }

    return payload;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new CliError("Request timed out.", { code: "timeout" });
    }

    if (error instanceof SyntaxError) {
      throw new CliError("API returned invalid JSON.", { code: "invalid_json" });
    }

    if (error instanceof CliError) {
      throw error;
    }

    throw new CliError(error.message || "Network request failed.", { code: "network_error" });
  } finally {
    clearTimeout(timeout);
  }
}

function buildGeocodeUrl(city, limit = 1) {
  const url = new URL(GEO_URL);
  url.searchParams.set("name", city);
  url.searchParams.set("count", String(limit));
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  return url;
}

function buildForecastUrl(place) {
  const url = new URL(FORECAST_URL);
  url.searchParams.set("latitude", String(place.latitude));
  url.searchParams.set("longitude", String(place.longitude));
  url.searchParams.set("current", "temperature_2m,wind_speed_10m,weather_code");
  url.searchParams.set("temperature_unit", "celsius");
  url.searchParams.set("wind_speed_unit", "kmh");
  url.searchParams.set("forecast_days", "1");
  url.searchParams.set("timezone", "auto");
  return url;
}

function shapePlace(place) {
  return {
    id: place.id,
    name: place.name,
    country: place.country,
    country_code: place.country_code,
    admin1: place.admin1,
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: place.timezone,
  };
}

async function searchPlaces(city, limit = 10) {
  const boundedLimit = Number.parseInt(String(limit), 10);
  if (!Number.isInteger(boundedLimit) || boundedLimit < 1 || boundedLimit > 100) {
    throw new CliError("--limit must be an integer from 1 to 100.", { code: "invalid_args" });
  }

  const data = await getJson(buildGeocodeUrl(city, boundedLimit));
  const places = Array.isArray(data.results) ? data.results.map(shapePlace) : [];
  return { query: city, count: places.length, places };
}

async function resolvePlace(city) {
  const results = await searchPlaces(city, 1);
  const place = results.places[0];
  if (!place) {
    throw new CliError(`No location found for "${city}".`, { code: "not_found" });
  }
  return place;
}

function shapeWeather(place, forecast) {
  const current = forecast.current || {};
  const weatherCode = current.weather_code;

  if (typeof current.temperature_2m !== "number" || typeof current.wind_speed_10m !== "number") {
    throw new CliError("Forecast response did not include current temperature and wind speed.", {
      code: "unexpected_response",
    });
  }

  return {
    city: place.name,
    temp_c: current.temperature_2m,
    wind_kph: current.wind_speed_10m,
    condition: WEATHER_CODES.get(weatherCode) || `Weather code ${weatherCode}`,
  };
}

async function todayForecast(city) {
  const place = await resolvePlace(city);
  const forecast = await getJson(buildForecastUrl(place));
  return shapeWeather(place, forecast);
}

async function doctor() {
  const checks = {
    command: "weather",
    version: VERSION,
    auth_required: false,
    auth_source: "none",
    node: process.version,
    endpoints: {
      geocoding: { url: GEO_URL, reachable: false },
      forecast: { url: FORECAST_URL, reachable: false },
    },
  };

  try {
    await getJson(buildGeocodeUrl("Berlin", 1));
    checks.endpoints.geocoding.reachable = true;
  } catch (error) {
    checks.endpoints.geocoding.error = error.message;
  }

  try {
    await getJson(`${FORECAST_URL}?latitude=52.52&longitude=13.41&current=temperature_2m&forecast_days=1`);
    checks.endpoints.forecast.reachable = true;
  } catch (error) {
    checks.endpoints.forecast.error = error.message;
  }

  checks.ok = checks.endpoints.geocoding.reachable && checks.endpoints.forecast.reachable;
  return checks;
}

async function rawGet(urlText) {
  if (!urlText) {
    throw new CliError("request get requires a URL.", { code: "invalid_args" });
  }

  let url;
  try {
    url = new URL(urlText);
  } catch {
    throw new CliError("request get requires an absolute URL.", { code: "invalid_args" });
  }

  if (url.protocol !== "https:" || !OPEN_METEO_HOSTS.has(url.hostname)) {
    throw new CliError("Raw requests are limited to HTTPS Open-Meteo endpoints.", {
      code: "invalid_args",
    });
  }

  const data = await getJson(url);
  return { method: "GET", url: url.toString(), data };
}

async function run(options) {
  const args = [...options.args];

  if (options.help) {
    printHelp();
    return;
  }
  if (options.interactive || args.length === 0) {
    await runInteractive(options);
    return;
  }

  if (args[0] === "doctor") {
    writeJson(await doctor(), options.pretty);
    return;
  }

  if (args[0] === "places") {
    const action = args[1];
    const rest = args.slice(2);

    if (action === "search") {
      const limit = takeFlagValue(rest, "--limit", "10");
      writeJson(await searchPlaces(cityFrom(rest), limit), options.pretty);
      return;
    }

    if (action === "resolve") {
      writeJson(await resolvePlace(cityFrom(rest)), options.pretty);
      return;
    }
  }

  if (args[0] === "forecast" && args[1] === "today") {
    writeJson(await todayForecast(cityFrom(args.slice(2))), options.pretty);
    return;
  }

  if (args[0] === "request" && args[1] === "get") {
    writeJson(await rawGet(args[2]), options.pretty);
    return;
  }

  writeJson(await todayForecast(cityFrom(args)), options.pretty);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (!options.help) printBanner();
  try {
    await run(options);
  } catch (error) {
    writeError(error, options.pretty);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  buildForecastUrl,
  buildGeocodeUrl,
  parseArgs,
  printBanner,
  shapePlace,
  shapeWeather,
  WEATHER_CODES,
};
