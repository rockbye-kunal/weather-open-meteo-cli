# Weather CLI

`weather` is a no-auth Open-Meteo CLI for Codex-friendly city weather reads.

## Install

From this repo:

```powershell
npm.cmd link
weather --help
```

Use `npm.cmd` in PowerShell on systems where `npm.ps1` is blocked by execution policy.

## Commands

```powershell
weather "New York"
weather --pretty "San Francisco"
weather --json doctor
weather --json places search Paris --limit 3
weather --json places resolve Berlin
weather --json forecast today Berlin
weather --json request get "https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&current=temperature_2m"
```

## JSON Policy

The default city command prints exactly:

```json
{"city":"Berlin","temp_c":8.8,"wind_kph":3.7,"condition":"Clear sky"}
```

Discovery, resolve, doctor, and raw request commands return stable JSON envelopes. Errors are written to stderr as:

```json
{"error":{"code":"not_found","message":"No location found for \"Atlantis\"."}}
```

Raw requests are read-only GET requests and are limited to HTTPS Open-Meteo hosts.
