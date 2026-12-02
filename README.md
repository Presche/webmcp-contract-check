# WebMCP Contract Check

English · [简体中文](README.zh-CN.md)

Catch WebMCP tool regressions in CI. Compare a browser's tool registry with a checked-in baseline, then validate recorded calls against the expected inputs and outputs. Missing tools, changed schemas and malformed results produce JSON findings and a failing exit code. Requires Node.js 22.11 or later and has no npm dependencies.

## Run the offline demo

```sh
npm test
npm run --silent check -- verify fixtures/baseline.json fixtures/passing.json
npm run --silent check -- verify fixtures/baseline.json fixtures/regression.json
npm run --silent check -- diff fixtures/baseline.json fixtures/baseline.json
```

The passing fixture exits `0`. The regression exits `1` and prints this finding:

```json
{
  "tool": "list_catalog_items",
  "path": "$/cases/0/output/items/0/available",
  "message": "expected boolean"
}
```

## Use it in CI

Check a known-good manifest into your project and have a browser test write a capture with both the current registry and the recorded calls. Run this command from this checkout:

```sh
npm run --silent check -- gate path/to/baseline.json path/to/capture.json
```

| Command | Evidence file | Checks |
| --- | --- | --- |
| `gate` | `tools` and `cases` | Registry changes, recorded calls, and at least one call for each still-registered baseline tool |
| `diff` | `tools` | Removed tools and changes to input or output schemas |
| `verify` | `cases` | Recorded inputs and outputs against the baseline |

Each manifest entry has `name`, `inputSchema`, and an optional `outputSchema`. Each case has a `tool` name and JSON `input` and `output` values. A checked tool needs an output schema. `gate` uses the baseline schema for existing tools and the captured schema for any recorded calls to newly added tools. `diff` and `gate` list added tools and flag schema changes for review, including changes that may be compatible.

The JSON report goes to stdout. Exit `0` means the requested checks passed. Exit `1` means one or more checks found a change, missing coverage or a contract violation. Exit `2` means the check could not run, for example because the evidence file was malformed or used unsupported schema keywords. The [project workflow](.github/workflows/ci.yml) exercises the CLI on Windows and Linux with Node 22 and 24.

## Capture the native browser demo

The capture utility launches an isolated headless Chromium profile and serves the included in-memory catalog only on a temporary loopback port. Supply the path of a Chromium-family browser with the experimental WebMCP feature.

```powershell
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$utf8 = [Text.UTF8Encoding]::new($false)
$capture = @(npm run --silent capture -- $edge)
if ($LASTEXITCODE -ne 0) { throw 'Native capture failed' }
[IO.File]::WriteAllText((Join-Path (Get-Location) 'capture.json'), ($capture -join "`n"), $utf8)
npm run --silent check -- verify fixtures/baseline.json capture.json
npm run --silent check -- gate fixtures/baseline.json capture.json
```

To capture a call returning a string instead of a boolean from PowerShell, add `--regression` after `$edge` in the capture command. The fixture decodes JSON-string results because its expected output is an object. The capture records the original transport encoding. On Edge 158, `verify` passes for the clean capture and `gate` reports the missing native output schema. The [saved captures](reports) let you reproduce both paths without a browser.

## Supported schemas

The supported subset is boolean schemas, a single JSON `type`, `properties`, `required`, boolean `additionalProperties`, `items`, `enum`, and `const`. `title` and `description` are ignored for comparison. The CLI reports other keywords as unsupported, including references, composition, and constraints such as `format`. Schema comparison normalizes key order and the order of required names and enum values. Review each reported schema change for compatibility with your consumers.

Chrome documented native `outputSchema` support from version 159 in its [November 26 API updates](https://developer.chrome.com/docs/ai/webmcp/updates). Browser capture depends on experimental APIs and headless execution support. See [candidate comparison](CANDIDATES.md) for repository evidence, decision rationale, and current demand signals.
## Verified on December 1, 2026

- Edge 158.0.4370.45 registered, discovered and executed the native demo tool in the original run. It returned a serialized JSON value and exposed no output schema. The known-good call passed and the deliberately changed output failed at the nested boolean field. A later headless launch timed out in the current workspace. The [saved captures](reports) remain usable for replay.
- The local Chrome 158.0.8127.88 headless launch exited with native status `0x80000003`, including on a blank page.
- Chrome for Testing 159.0.8154.33 and 160.0.8194.0 registered, discovered and executed the demo tool with a native output schema on both Windows and Ubuntu GitHub Actions runners. Each valid capture passed `gate`. Each deliberately invalid result was reported at `$/cases/0/output/items/0/available`. The [browser compatibility workflow](.github/workflows/browser-compat.yml) reproduces the test using headless Chrome on Windows and Chrome under Xvfb on Ubuntu. These tests use browser testing feature flags.
- Run `npm run --silent bench` to measure offline validation of 10,000 repeated fixture cases over five rounds. The measurement excludes browser startup, file parsing and network time. See the [original Windows sample](reports/benchmark-win32.json).
