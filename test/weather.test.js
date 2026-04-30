const assert = require("node:assert/strict");
const test = require("node:test");

const {
  buildForecastUrl,
  buildGeocodeUrl,
  parseArgs,
  shapePlace,
  shapeWeather,
  WEATHER_CODES,
} = require("../bin/weather.js");

test("parseArgs separates global flags from command args", () => {
  assert.deepEqual(parseArgs(["--json", "--pretty", "places", "search", "Paris"]), {
    json: true,
    pretty: true,
    help: false,
    interactive: false,
    args: ["places", "search", "Paris"],
  });
});

test("parseArgs supports interactive flags", () => {
  assert.deepEqual(parseArgs(["-i"]), {
    json: false,
    pretty: false,
    help: false,
    interactive: true,
    args: [],
  });
});

test("buildGeocodeUrl uses Open-Meteo geocoding defaults", () => {
  const url = buildGeocodeUrl("New York", 3);

  assert.equal(url.hostname, "geocoding-api.open-meteo.com");
  assert.equal(url.pathname, "/v1/search");
  assert.equal(url.searchParams.get("name"), "New York");
  assert.equal(url.searchParams.get("count"), "3");
  assert.equal(url.searchParams.get("language"), "en");
  assert.equal(url.searchParams.get("format"), "json");
});

test("buildForecastUrl requests today's current weather fields", () => {
  const url = buildForecastUrl({ latitude: 52.52, longitude: 13.41 });

  assert.equal(url.hostname, "api.open-meteo.com");
  assert.equal(url.pathname, "/v1/forecast");
  assert.equal(url.searchParams.get("latitude"), "52.52");
  assert.equal(url.searchParams.get("longitude"), "13.41");
  assert.equal(url.searchParams.get("current"), "temperature_2m,wind_speed_10m,weather_code");
  assert.equal(url.searchParams.get("temperature_unit"), "celsius");
  assert.equal(url.searchParams.get("wind_speed_unit"), "kmh");
  assert.equal(url.searchParams.get("forecast_days"), "1");
  assert.equal(url.searchParams.get("timezone"), "auto");
});

test("shapePlace keeps stable location fields", () => {
  assert.deepEqual(
    shapePlace({
      id: 1,
      name: "Berlin",
      country: "Germany",
      country_code: "DE",
      admin1: "Berlin",
      latitude: 52.52437,
      longitude: 13.41053,
      timezone: "Europe/Berlin",
      population: 3426354,
    }),
    {
      id: 1,
      name: "Berlin",
      country: "Germany",
      country_code: "DE",
      admin1: "Berlin",
      latitude: 52.52437,
      longitude: 13.41053,
      timezone: "Europe/Berlin",
    },
  );
});

test("shapeWeather returns requested first-job JSON fields", () => {
  assert.deepEqual(
    shapeWeather(
      { name: "Berlin" },
      { current: { temperature_2m: 8.8, wind_speed_10m: 3.7, weather_code: 2 } },
    ),
    {
      city: "Berlin",
      temp_c: 8.8,
      wind_kph: 3.7,
      condition: "Partly cloudy",
    },
  );
});

test("WMO code map includes clear sky", () => {
  assert.equal(WEATHER_CODES.get(0), "Clear sky");
});
