# weather-open-meteo-cli

A small, no-auth weather CLI built so an AI agent (Codex, Claude, etc.) can use it as a tool. Wraps the free [Open-Meteo](https://open-meteo.com/) API and emits stable JSON suitable for piping into `jq`, scripts, or another agent.

```
 __        __         _   _
 \ \      / /__  __ _| |_| |__   ___ _ __
  \ \ /\ / / _ \/ _` | __| '_ \ / _ \ '__|
   \ V  V /  __/ (_| | |_| | | |  __/ |
    \_/\_/ \___|\__,_|\__|_| |_|\___|_|
              Open-Meteo CLI
```

## Why

Pasting Open-Meteo docs into every agent conversation gets old fast. This CLI gives the agent **one command to learn once** and reuse everywhere — `weather <city>` returns the same shape every time, so prompts stay short and parsing stays predictable.

It follows the pattern from OpenAI's [Create a CLI Codex can use](https://developers.openai.com/codex/use-cases/agent-friendly-clis) guide: composable subcommands, stable JSON, no auth, no surprises.

## Install

From the repo root:

```powershell
npm link
weather --help
```

Use `npm.cmd link` on PowerShell hosts where `npm.ps1` is blocked by execution policy. To remove later: `npm unlink -g weather-open-meteo-cli`.

Requires Node 18+ (uses the global `fetch` and `node --test`).

## Usage

```powershell
weather Tokyo                                  # default JSON
weather --pretty "San Francisco"               # indented JSON
weather --interactive                          # prompt for city
weather --json doctor                          # health check
weather --json places search Paris --limit 3   # geocoding search
weather --json places resolve Berlin           # resolve to one place
weather --json forecast today Berlin           # explicit forecast call
weather --json request get "https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&current=temperature_2m"
```

The default `weather <city>` returns exactly:

```json
{"city":"Tokyo","temp_c":14.1,"wind_kph":1.8,"condition":"Partly cloudy"}
```

Discovery and read commands return stable JSON envelopes. Errors go to stderr with a non-zero exit:

```json
{"error":{"code":"not_found","message":"No location found for \"Atlantis\"."}}
```

The ASCII banner prints on **stderr** and never leaks into stdout, so `weather Tokyo | jq` stays clean.

## Project layout

```
bin/weather.js     # the CLI (single file, no runtime deps)
test/weather.test.js   # unit tests for argv parsing, URL building, JSON shapes
server.js          # tiny static file server for the demo page on :5173
index.html / script.js / styles.css   # demo UI scaffold
WEATHER_CLI.md     # condensed CLI reference
```

## Tests

```powershell
npm test
```

Covers argv parsing, Open-Meteo URL construction, JSON shaping, and the WMO weather-code map. No network calls.

## Demo page

```powershell
npm start    # http://127.0.0.1:5173
```

Serves the static demo UI. The CLI itself does not need the server — they are independent.

## Use it from an agent

Save a Codex/Claude skill that points at this command, e.g.:

> Use `$weather` to fetch today's forecast. The default form is `weather <city>` and returns `{city, temp_c, wind_kph, condition}`. For multiple matches, use `weather --json places search <city> --limit N` first, then `weather --json forecast today <city>`.

That's the whole integration — one command, one JSON shape, no auth.
