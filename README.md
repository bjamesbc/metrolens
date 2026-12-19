# MetroLens

An open-source AI analyst for US metro housing data. Ask a question such as "Is Phoenix cooling faster than Tampa?" and an agent answers from public data, with the numbers, a chart and the sources it used.

> **Status: milestone 1 in progress.** Working today: the API and web shells, a production API image that CI builds and smoke-tests, and a local Postgres with pgvector. Not built yet: the housing data, the agent, the MCP server and a hosted demo. The [roadmap](docs/roadmap.md) has the order.

## The idea

One framework-free TypeScript core holds the domain and every query. Three thin adapters sit on top of it:

- a REST API (NestJS),
- a tool-calling agent (Claude),
- an MCP server, so Claude Desktop and other MCP clients can query the same data.

Each tool is defined once, as a Zod schema in the core, and every adapter derives its contract from that single definition. A lint rule, with a test behind it, stops framework code from entering the core.

### Planned architecture

```mermaid
flowchart LR
  subgraph clients["Clients"]
    web["Web app (React)"]
    desktop["Claude Desktop"]
    other["Other MCP clients"]
  end

  subgraph api["apps/api (NestJS)"]
    rest["REST endpoints"]
    agent["Agent endpoint"]
    mcp["MCP server over HTTP"]
  end

  stdio["Local MCP package (stdio)"]
  core["packages/core: domain, query handlers, Zod tool contracts"]
  db["packages/db (Drizzle)"]
  pg[("Postgres + pgvector")]
  ingestion["apps/ingestion"]
  sources["FHFA, BLS, Census, Federal Reserve"]
  claude["Anthropic API"]

  web --> rest
  web --> agent
  other --> mcp
  desktop --> stdio
  stdio -. "public REST API" .-> rest

  rest --> core
  agent --> core
  mcp --> core
  agent --> claude

  core -- "repository ports" --> db
  db --> pg
  sources --> ingestion
  ingestion --> core
```

Every arrow into `packages/core` is an adapter. The API and the agent call the same query handlers, and the ingestion calls the step that checks and saves the numbers. The core defines the repository interfaces it needs, and `packages/db` implements them, so the core never imports a database library. The local MCP package has no database, so it reaches the data through the public REST API.

Scope, the reasoning behind this design and the milestones are in [docs/roadmap.md](docs/roadmap.md).

## Repository layout

| Path | Purpose |
|---|---|
| `packages/core` | Domain and application layer. No framework imports. |
| `packages/db` | Postgres tables and migrations (Drizzle), loading the list of metros and metrics, and storing the imported numbers. |
| `apps/api` | NestJS adapter. So far a single `/health` endpoint. |
| `apps/ingestion` | Downloads public data and stores it. House prices, the unemployment rate and the 10-year Treasury yield. |
| `apps/web` | React app (Vite). So far a shell that shows the API's health. |
| `tooling` | Tests for repo-wide rules, such as the core import boundary. |
| `compose.yaml` | Local Postgres with pgvector, and an opt-in run of the API image. |
| `docs/roadmap.md` | What is planned and in what order. |
| `docs/ingestion.md` | How data gets into the database, and what is custom for each source. |
| `docs/local-development.md` | How to run everything locally, and what Docker does. |

More packages and apps appear here as the milestones land.

## Getting started

Requires Node 26, pnpm 10 and, for the database tests, Docker running.

```sh
pnpm install
pnpm test
```

To run the API and the web app together, with reload on save:

```sh
pnpm dev
```

Then open http://localhost:5173. No configuration is needed; `.env.example` lists the optional settings.

The full setup, including the local database and how Docker is used, is in [docs/local-development.md](docs/local-development.md).

Other checks: `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm format:check`. CI runs all of them on every pull request.

## How this is built

Claude Code writes most of the code, and I plan the work, review every change and decide what merges. Commits it helped write say so in their trailers. These checks apply to every change, whoever wrote it:

- **Written rules.** [AGENTS.md](AGENTS.md) holds the architecture rules, commands and conventions that every coding agent reads at the start of a session. [CLAUDE.md](CLAUDE.md) imports it and adds only what is specific to Claude Code.
- **Rules enforced by tools.** The core import boundary is a lint rule with its own tests, so it does not depend on the agent or a reviewer remembering it. Lint also limits how long and complex a function can get.
- **Independent agent review.** A second agent, with read-only access, reviews my pull requests and checks each finding again after a fix. [How it works](docs/agent-review.md).
- **Small pull requests.** `main` is protected: every change goes through a pull request, and CI must pass before it can merge.
- **Careful dependencies.** New package versions wait seven days before they can be installed, CI actions are pinned to a commit, and Docker base images to a digest.

Committed agent permissions block opening local secret files, `terraform apply` and force-pushes, and ask before any Azure command. [Project skills](.claude/skills) hold the steps for recurring work: adding a tool contract, recording a decision, and checking a change before a pull request.

## License

[MIT](LICENSE)
