# Local development

How to run MetroLens on your machine, and what Docker is doing while you do.

## Quick start

Requires Node 26, pnpm 10 and Docker Desktop (running).

```sh
pnpm install
docker compose up -d --wait   # Postgres with pgvector, in the background
pnpm db:migrate               # creates the tables and loads the places and metrics
pnpm dev                      # API on :3000 and web app on :5173, reloading on save
```

Open http://localhost:5173. To stop: `Ctrl+C` for the apps, `docker compose down` for the database.

To load real data, run `pnpm ingest house-prices` and `pnpm ingest treasury-yield`. `pnpm ingest unemployment-rate` needs a free key first. [ingestion.md](ingestion.md) explains all three.

Run `pnpm db:migrate` again whenever a pull has added a migration. Running it when nothing changed is harmless.

No configuration is needed. To change a port or an address, copy `.env.example` to `.env` and edit it.

## What runs where

| Piece | Runs | Why |
|---|---|---|
| Postgres + pgvector | in Docker | Nothing to install, and the same version for everyone |
| API (`apps/api`) | on your machine, via `pnpm dev` | A save rebuilds and restarts it in about a second; breakpoints work with no setup |
| Web app (`apps/web`) | on your machine, via `pnpm dev` | Vite updates the browser without a refresh |

The apps could run in containers too, but file watching through a container on Windows and macOS is slower and less reliable, and debugging needs extra wiring. Containers are used where they help: for services you would otherwise have to install, and for the image that is deployed.

## The two jobs Docker does

Docker appears in two files, for two different purposes.

| | Local services | Production image |
|---|---|---|
| File | `compose.yaml` | `apps/api/Dockerfile` |
| What it gives you | Postgres with pgvector, started with one command | The API packaged with Node and its dependencies, ready to run anywhere |
| When it is used | Every day during development | Built in CI on every pull request; deployed to Azure Container Apps |

### Local services: `compose.yaml`

Compose describes a set of containers and starts them together.

- **`postgres`** uses the official pgvector image, which is Postgres with the vector extension already installed.
  - A named volume keeps your data across restarts. `docker compose down --volumes` deletes it for a clean start.
  - A health check lets scripts and other services wait until the database accepts connections.
  - The port is bound to `127.0.0.1`, so the database is reachable from your machine only, not from other devices on your network.
- **`api`** is opt-in. It builds and runs the production image, for the times you want to check that image and not the dev server:

  ```sh
  docker compose --profile image up --build api
  ```

  Stop `pnpm dev` first, because both use port 3000.

### The production image: `apps/api/Dockerfile`

The image is built in two stages, the same idea as the SDK and runtime images in .NET: one image compiles the code, a second, smaller one runs it.

1. **Build stage.** Installs dependencies from the lockfile, compiles, then uses `pnpm deploy` to gather the API and its production dependencies into one standalone folder.
2. **Runtime stage.** Starts again from a clean Node image and copies in only that folder: `dist`, `node_modules` and `package.json`. Compilers, test tools and source files are left behind.

Dependencies are downloaded before the source code is copied in. Docker caches each step, so when only code changes, the download step is reused and the build takes seconds.

Three details make the image suitable for production:

- **It runs as a non-root user.** The process runs as `node`, and its code is owned by root, so even a compromised process cannot modify the application or do anything that needs administrator rights inside the container.
- **The base image is pinned by version and digest.** The same Dockerfile always builds on the same base. Security updates still arrive, as Dependabot pull requests that go through CI before they merge.
- **`.dockerignore` limits what the build can see.** `node_modules`, `.git`, local `.env` files and private notes never enter the build, which keeps it fast and makes it impossible to bake a local secret into an image by mistake.

To build and run it directly:

```sh
docker build -f apps/api/Dockerfile -t metrolens-api .
docker run --rm -p 3000:3000 metrolens-api
```

## Configuration and secrets

One image runs everywhere; only the configuration differs.

| Where | Configuration comes from |
|---|---|
| `pnpm dev` | Built-in defaults, overridden by `.env` at the repo root if it exists |
| `compose.yaml` | The same `.env`, with the same defaults |
| CI | Nothing: the defaults are enough to build and smoke-test |
| Azure | Environment variables set on the Container App, with secrets held in Key Vault |

- `.env.example` is committed and lists every setting with a safe local value. `BLS_API_KEY` is empty there, because each person needs their own.
- `.env` is your own copy and is gitignored.
- The image contains no settings beyond defaults and no secrets.
- Only the dev script, `pnpm db:migrate` and `pnpm ingest` load `.env`. The compiled API and the container read real environment variables and nothing else, so a stray file cannot change production behaviour.

The local database password in `.env.example` is not a secret: it protects a container that listens on your machine only and holds public data.

## Working with Claude Code

`.claude/settings.json` is committed, so everyone who opens this repository in Claude Code gets the same guardrails.

| Guardrail | What it covers |
|---|---|
| Blocked | Reading or editing `.env` files (except `.env.example`), Terraform state, plan and variable files; `terraform apply` and `destroy`; force-pushing; `npm install`, because this repository uses pnpm only |
| Asks you first | Any `az` command, any other `terraform` command (several print or change the state, which can hold secrets), merging a pull request, deleting a Docker volume |
| Automatic | Prettier formats each file Claude edits |

- **These rules prevent accidents; they are not a security boundary.** A script can still open a file that Claude is blocked from reading, and a command written in an unusual way can miss its rule. GitHub's own protection of `main` applies whatever an agent types. Keep production secrets off your machine: they belong in Key Vault, and only GitHub Actions deploys.
- **The sandbox depends on your system.** It limits which files a command can change and which sites it can reach, and runs on macOS, Linux and WSL2. On Windows itself it is not available, so commands run without it. `docker compose` and `docker build` can run outside it, because they need the Docker engine.
- **Command rules are written twice,** for Bash and for PowerShell, because Claude Code matches them separately. Add both when you add one.
- **Worktrees.** A session started in a worktree sits below the main checkout, so rules for secret files start with `//**/`, which matches anywhere on the machine. `.env.*` cannot, because the `.env.example` exception would stop working, so add any new variant by name, as both `Read(//**/.env.x)` and `Edit(//**/.env.x)`.
- **Personal settings** go in `.claude/settings.local.json`, which is gitignored. They can add rules but cannot lift a block set here.

## What CI does with Docker

On every pull request, CI:

1. checks that `compose.yaml` is valid;
2. builds the API image exactly as a deploy would;
3. starts it and requires `GET /health` to answer with the commit being built.

A broken Dockerfile is caught before it reaches `main`. The image is not pushed anywhere at this stage; the registry and the deploy come with the infrastructure work.

## Changing the database

`packages/db` is the only code that talks to Postgres. `src/schema.ts` describes the tables, and `migrations/` holds the SQL that builds them, in order.

1. Edit `src/schema.ts`.
2. Run `pnpm --filter @metrolens/db db:generate --name <what_changes>`. Drizzle compares the schema with the last migration and writes the next one.
3. Read the SQL, and commit it with the schema.
4. Run `pnpm db:migrate`.

Never edit a migration that is on `main`. Databases that already ran it will not run it again, so add a new one. If `main` gained a migration while you worked, merge `main`, delete yours and generate it again: Drizzle skips a migration that is older than the last one a database ran.

## Tests that need Docker

The tests in `packages/db` use Testcontainers, a library that starts a throwaway Postgres container for a test run and removes it afterwards. So `pnpm test` needs Docker running, but not `docker compose up`: each run gets its own clean database, so tests never touch your development data. CI runners have Docker built in, so the same tests run there.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `failed to connect to the docker API` | Docker Desktop is not running | Start it and wait until the engine is ready |
| `Port 5173 is already in use` | Another dev server is running, possibly a leftover | Stop it. The port is fixed because the API's default CORS setting names it |
| `pnpm db:migrate` fails with `ECONNREFUSED` | Postgres is not running | `docker compose up -d --wait` |
| `pnpm test` fails with `Could not find a working container runtime strategy` | Docker is not running | Start Docker Desktop |
| `port is already allocated` for 5432 | Another Postgres is running on this machine | Set `POSTGRES_PORT` in `.env` to a free port and update `DATABASE_URL` to match |
| The page says "The API could not be reached" | The API is not running, or the web app is on a different origin from the one the API allows | Check the `pnpm dev` output, and `CORS_ALLOWED_ORIGINS` if you changed any port |
| `pnpm install` sits with no output | It is waiting for a confirmation | Press Enter, or run it again |
