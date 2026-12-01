# Candidate comparison — 2026-12-01 (Asia/Shanghai)

## Decision

Build a first release of WebMCP Contract Check. The target is web developers who already expose structured browser tools and need a CI gate for changes in the tool registry and recorded JSON calls. On November 26, Chrome documented its new `outputSchema` capability for Chrome 159 and told browser-agent implementers to validate outputs themselves because the behavior for invalid results is unspecified. On the same page it documents registry object changes for Chrome 160. This creates an immediate integration and regression-testing question. [Chrome release notes](https://developer.chrome.com/docs/ai/webmcp/updates)

Chrome Labs WebMCP Evals evaluates whether an agent chooses the expected tools. Chrome Labs also supplies an interactive tool inspector. Playwright supplies discovery and invocation APIs. The slice here is an offline diff and replay gate with stable JSON findings and exit codes, with a local demo that exercises native discovery and execution. Equivalent tools may exist outside the searched projects. Verify direct adoption through public issues or independent projects before investing in a larger compatibility matrix. [Chrome Labs tooling](https://github.com/GoogleChromeLabs/webmcp-tools) · [Playwright WebMCP API](https://playwright.dev/docs/api/class-webmcp)

[Siteverb](https://github.com/siteverb/siteverb) is a direct peer. Its published tooling includes a contract manifest, static drift checks, browser journeys and a GitHub Action. This project's smaller scope is replaying saved JSON captures with zero dependencies, including captures from projects that already register tools through other frameworks. Direct adoption of this offline workflow remains unverified.

## Comparison

Stars were sampled on December 1, 2026, as displayed by GitHub. K denotes rounding on the source page. Repository ages are shown as creation years verified using GitHub repository search's `created:` filter. The 7-day & 30-day columns are unknown where the same repository was absent from the checked history; they are not inferred from totals.

### 1. WebMCP contract regression — selected

| Repository | Relationship | Created | Stars | 7 / 30 day gains | Release or activity checked |
|---|---|---:|---:|---|---|
| [siteverb/siteverb](https://github.com/siteverb/siteverb) | Direct: contract drift, browser journeys and CI | Sep 2026 | 0 | Unknown / unknown | [Published @siteverb/audit 0.1.1](https://www.npmjs.com/package/@siteverb/audit) |
| [GoogleChromeLabs/webmcp-tools](https://github.com/GoogleChromeLabs/webmcp-tools) | Closest: tool inspector and model-based evals | 2026 | 810 | Unknown / unknown | [Nov 30 repository workflow](https://github.com/GoogleChromeLabs/webmcp-tools/actions) |
| [GoogleChromeLabs/use-webmcp-tool](https://github.com/GoogleChromeLabs/use-webmcp-tool) | Adjacent: React registration utility | 2026 | 204 | Unknown / unknown | [Nov 25 repository update](https://github.com/orgs/GoogleChromeLabs/repositories?q=webmcp) |
| [webmachinelearning/webmcp](https://github.com/webmachinelearning/webmcp) | Adjacent: specification and implementation status | 2025 | 5.1k | Unknown / unknown | [Living specification and implementation status](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md) |
| [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) | Adjacent: browser development and inspection | 2025 | 59.9k | +1,061 / unknown | [v1.14.0](https://github.com/ChromeDevTools/chrome-devtools-mcp/releases/tag/chrome-devtools-mcp-v1.14.0) · [Nov 30 archived GitHub Trending weekly](https://ageshio.dev/archive/2026-11-30/) |

The +1,061 figure is GitHub Trending's displayed stars for the week in a third-party archive. It measures adjacent browser tooling and provides no growth estimate for the WebMCP contract-testing niche.

Siteverb's total and creation month were verified with GitHub repository search filters on December 1.

### 2. Inference benchmark reproducibility — deferred

Recent signal: [llama.cpp v1.1.0, Nov 26](https://github.com/ggml-org/llama.cpp/releases/tag/v1.1.0). Candidate users are inference teams comparing the same workload across local or hosted serving runtimes. AIPerf and GuideLLM already cover key measurement workflows. A useful new project would need a specific portability gap and repeatable same-hardware experiments with pinned workloads.

| Repository | Relationship | Created | Stars | 7 / 30 day gains | Release or activity checked |
|---|---|---:|---:|---|---|
| [ai-dynamo/aiperf](https://github.com/ai-dynamo/aiperf) | Direct: workload profiling and performance analysis | 2025 | 924 | Unknown / unknown | [v0.14.0, Nov 20](https://github.com/ai-dynamo/aiperf/releases/tag/v0.14.0) |
| [vllm-project/guidellm](https://github.com/vllm-project/guidellm) | Direct: inference serving benchmarks | 2024 | 1.8k | Unknown / unknown | [Release history](https://github.com/vllm-project/guidellm/releases) |
| [huggingface/inference-benchmarker](https://github.com/huggingface/inference-benchmarker) | Direct: text generation benchmarks | 2024 | 178 | Unknown / unknown | [v1.1.0](https://github.com/huggingface/inference-benchmarker/releases/tag/v1.1.0), release page was cached |

### 3. Agent trace regression — deferred

Recent signals: [Phoenix 22.1.0, Nov 26](https://github.com/Arize-ai/phoenix/releases/tag/arize-phoenix-v22.1.0) and [Langfuse 4.90.0, Nov 30](https://github.com/langfuse/langfuse/releases/tag/v4.90.0). Candidate users are agent teams reproducing a tool-call regression from their traces. Existing observability and eval platforms cover much of the need. A portable replay fixture may have value if multiple independent projects report the same gap.

| Repository | Relationship | Created | Stars | 7 / 30 day gains | Release or activity checked |
|---|---|---:|---:|---|---|
| [langfuse/langfuse](https://github.com/langfuse/langfuse) | Close: production tracing and evaluation | 2023 | 38k | Unknown / unknown | v4.90.0, Nov 30 |
| [Arize-ai/phoenix](https://github.com/Arize-ai/phoenix) | Close: agent tracing and evaluation | 2022 | 12.5k | Unknown / unknown | 22.1.0, Nov 26 |
| [traceloop/openllmetry](https://github.com/traceloop/openllmetry) | Adjacent: OpenTelemetry instrumentation | 2023 | 7.6k | Unknown / unknown | [0.63.1, Nov 16](https://github.com/traceloop/openllmetry/releases/tag/0.63.1) |
