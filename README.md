<h1 align="center">BlastRadius</h1>

<p align="center"><strong>See what a change could affect before you ship it.</strong></p>

<p align="center">
  <a href="https://blastradius-api-f1c9b5c3-14a5-40e9-9d7e-8d90f20a044a.fly.dev">Live app</a>
  · <a href="https://blastradius-api-f1c9b5c3-14a5-40e9-9d7e-8d90f20a044a.fly.dev/#simulator">Simulator</a>
  · <a href="https://blastradius-api-f1c9b5c3-14a5-40e9-9d7e-8d90f20a044a.fly.dev/api/docs">API docs</a>
  · <a href="#run-locally">Run locally</a>
</p>

BlastRadius is an infrastructure impact-analysis workspace for **INNOVEDAM 2026 PS-04: Before It Breaks**. Simulate a change, inspect downstream exposure, and compare mitigation assumptions.

> Results model the supplied topology and evidence; they do not guarantee production safety.

## See the graph

Real workbook neighborhood centered on **S006 (`identity-queue`)**. Arrows show **provider → consumer**; select a node in the app to inspect its details and evidence.

```mermaid
flowchart LR
    subgraph Graph["Dependency neighborhood · provider → consumer"]
        direction TB
        S006["S006 · identity-queue<br/>SELECTED · Queue"]
        S001["S001 · identity-gateway"]
        S007["S007 · identity-adapter"]
        S008["S008 · identity-scheduler"]
        S009["S009 · identity-reporting"]
        S011["S011"]
        S017["S017"]

        S006 -->|"L002 · Data · Soft · Observed"| S001
        S006 -->|"L008 · Event · Soft · Confirmed"| S007
        S006 -->|"L011 · Data · Hard · Inferred"| S008
        S006 -->|"L013 · Data · Hard · Confirmed"| S009
        S007 -->|"L015 · API · Hard · Confirmed"| S009
        S007 -->|"L018 · API · Hard · Observed"| S011
        S007 -->|"L029 · API · Hard · Observed"| S017
    end

    subgraph Details["Selected component"]
        direction TB
        Name["identity-queue"]
        Domain["Domain: Identity"]
        Type["Type: Queue"]
        Criticality["Criticality: Tier 2"]
        Owner["Owner: Team A"]
        Connections["Providers: 0<br/>Consumers: 4"]
    end
```

### CH013 benchmark example

Run practice change **CH013** against `S006`. Then isolate `L008` in the Mitigation Lab to compare the baseline with a request-local variant.

| Metric | Baseline | `L008` isolated |
| --- | ---: | ---: |
| Downstream exposure | 22 | 3 |
| Baseline risk breakdown | 1 High · 15 Degraded · 6 Uncertain | Recomputed |
| Downstream Tier 0 exposure | 6 | 0 |

`L008` isolation is an assumption. The changed root is excluded from downstream totals.

## How a simulation works

```mermaid
flowchart LR
    Input["Practice case<br/>or custom change"] --> Validate["Validate component<br/>and change type"]
    Validate --> Gate["Filter eligible<br/>first-hop contracts"]
    Gate --> Traverse["Traverse provider<br/>to consumer"]
    Traverse --> Risk["Find strongest path<br/>by weakest edge"]
    Traverse --> Hops["Compute reachability<br/>and minimum hops"]
    Risk --> Explain["Attach evidence<br/>and owner actions"]
    Hops --> Explain
    Explain --> Result["Impact report<br/>and exports"]
    Result --> Decision{"Test mitigation?"}
    Decision -->|Yes| Sandbox["Copy topology<br/>for this request"]
    Sandbox --> Recompute["Rerun and compare<br/>baseline vs variant"]
    Decision -->|No| Done["Review or evaluate"]
```

### Contract gate and risk

```mermaid
flowchart TD
    Change{"Change type"} -->|Unavailable| All["All first-hop contracts"]
    Change -->|API incompatible| API["API"]
    Change -->|Schema incompatible| Data["Data"]
    Change -->|Event incompatible| Event["Event"]
    Change -->|Auth incompatible| Auth["Auth"]
    All --> First["Eligible first hop"]
    API --> First
    Data --> First
    Event --> First
    Auth --> First
    First --> Later["Later hops: any contract"]
    Later --> Edge["Classify edge"]
    Edge --> Hard{"Hard + Confirmed<br/>or Observed?"}
    Hard -->|Yes| High["High"]
    Hard -->|No| Soft{"Soft + Confirmed<br/>or Observed?"}
    Soft -->|Yes| Degraded["Degraded"]
    Soft -->|No| Uncertain["Uncertain"]
    High --> Score["Path = weakest edge<br/>Component = strongest path"]
    Degraded --> Score
    Uncertain --> Score
    Root["Root = High"] --> Score
```

Unknown strength, Inferred evidence, and unsupported classifications are **Uncertain**. Risk order is `High > Degraded > Uncertain > Unexposed`. Minimum hops are computed separately; paths cannot re-enter the root.

## Mitigation sandbox

```mermaid
flowchart LR
    Base["Immutable baseline graph"] --> Copy["Request-local copy"]
    Copy --> Edit{"Selected edit"}
    Edit --> Isolate["Isolate edge"]
    Edit --> Soften["Model Hard → Soft"]
    Edit --> Evidence["Change evidence assumption"]
    Edit --> Fallback["Add proposed dependency"]
    Edit --> Compatible["Assume backward compatibility"]
    Isolate --> Variant["Build variant graph"]
    Soften --> Variant
    Evidence --> Variant
    Fallback --> Variant
    Compatible --> Variant
    Variant --> Simulate["Rerun simulator"]
    Base --> Compare["Compare risk and edges"]
    Simulate --> Compare
```

Edits: `isolate`, `soften`, `evidence`, `add`, and `compatible`. They affect only the sandbox; backward compatibility cannot mitigate `Unavailable`.

## Features and data

```mermaid
flowchart LR
    Infrastructure["Infrastructure<br/>search + cycles"] --> Simulator["Simulator<br/>practice or custom change"]
    Dataset["Dataset<br/>inspect + validate"] --> Simulator
    Simulator --> Report["Impact report<br/>paths + evidence + export"]
    Simulator --> Mitigation["Mitigation Lab<br/>sandbox comparison"]
    Evidence["Evidence Explorer<br/>historical telemetry"] --> Report
    Evaluation["Evaluation<br/>practice + custom cases"] --> Report
    Repository["Repository workspace<br/>GitHub + InsForge"] --> Saved["Saved inspection reports"]
```

The fictional workbook contains **60 components, 107 dependencies, 600 telemetry observations, and 36 practice cases**; it has no official answer key. The local benchmark works offline after setup; the hosted app uses a fixed workbook.

## Run locally

**Requirements:** Python 3.12, Node.js 22.12+, npm, and Make.

```bash
git clone https://github.com/eshanthh/Blast-Radius.git
cd Blast-Radius
make setup
make dev
```

Open the UI at [127.0.0.1:5173](http://127.0.0.1:5173). The API runs at [127.0.0.1:8000](http://127.0.0.1:8000); health is available at `/api/health`, interactive docs at `/api/docs`.

| Command | Purpose |
| --- | --- |
| `make setup` · `make dev` | Install dependencies · start app |
| `make test` · `make build` | Run tests/checks · build frontend |
| `make evaluate` | Run the benchmark; no browser required |
| `make smoke` | Playwright tests; requires Google Chrome by default |

Start the app before `make smoke`. Set `BLASTRADIUS_BROWSER` to use another installed Chromium channel. To serve the built app and API from port 8000, run `make build`, then `make api`.

## API example

`POST /api/simulations` accepts `component_id` and `change_type`. `urgency` defaults to `Planned`; `description` is optional.

```bash
curl -fsS http://127.0.0.1:8000/api/simulations \
  -H 'Content-Type: application/json' \
  -d '{"component_id":"S006","change_type":"Unavailable","urgency":"Planned"}'
```

Useful routes: `GET /api/health`, `GET /api/workspace`, `GET /api/components`, `GET /api/topology`, `GET /api/telemetry`, `POST /api/simulations/mitigate`, `POST /api/simulations/batch`. See [OpenAPI](https://blastradius-api-f1c9b5c3-14a5-40e9-9d7e-8d90f20a044a.fly.dev/api/openapi.json) for all routes and schemas.

## Validation and limits

- Engine tests compare seeded small graphs with an independent solver; all 36 practice cases were deterministic on repeat runs.
- No answer key is provided, so practice runs do not measure accuracy. Telemetry is historical context, not proof of causality.
- Limits: JSON 128 KiB, XLSX 2 MiB, batch 100 scenarios. Recent results are cached in memory and may expire.

## More information

See the [architecture](docs/ARCHITECTURE.md), [algorithm](docs/ALGORITHM.md), [API](docs/API.md), [evaluation](docs/EVALUATION.md), [assumptions](docs/ASSUMPTIONS.md), [InsForge setup](docs/INSFORGE.md), [workspace auth](docs/WORKSPACE_AUTH.md), and [demo script](docs/DEMO_SCRIPT.md).

## Credits

**Project contributors:** Abhigyan Singh, Eshanth Arjun, Bhanu Agarwal, Kunal, and Sainiki.

OpenAI Codex assisted with implementation and documentation; ImageGen produced interface references. The participant workbook and Rules sheet define the benchmark. The deterministic simulation engine does not use an LLM. When a user sends a Snorlax chat question, the message and selected workbook/simulation context are sent to Gemini; private repository code is not included.

### Snorlax assistant

Open the floating Snorlax to ask about BlastRadius, the workbook, or your current simulation. Drag it anywhere with mouse/touch, or move it with arrow keys. [Chatbot setup and API details](docs/CHATBOT.md) explain server-side Gemini configuration.
