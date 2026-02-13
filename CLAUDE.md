# Open Mercato — Claude Code Guide

Open Mercato is a modular, multi-tenant SaaS platform for commerce and business operations. It is a Yarn 4 monorepo orchestrated by Turborepo, built on Next.js 16, React 19, MikroORM 6 (PostgreSQL + pgvector), and TypeScript 5.9.

## Quick Reference

```bash
yarn dev                  # Build packages + start dev server (hot reload)
yarn build                # Full production build (packages → generate → app)
yarn build:packages       # Build packages only
yarn lint                 # ESLint across all packages
yarn typecheck            # TypeScript type checking
yarn test                 # Jest tests across all packages
yarn generate             # Regenerate module registries
yarn db:generate          # Generate MikroORM migrations from entities
yarn db:migrate           # Apply pending migrations
yarn initialize           # Full tenant initialization (runs each module's setup.ts)
yarn dev:greenfield       # Fresh dev environment: build + generate + initialize + dev
```

**Node requirement**: 24.x | **Package manager**: Yarn 4.12.0 | **Build orchestrator**: Turborepo

## Detailed Agent Instructions

@AGENTS.md

## Project Architecture

### Monorepo Layout

```
open-mercato/
├── apps/
│   ├── mercato/          # Main Next.js 16 app (App Router)
│   │   ├── src/app/      # Next.js routes (backend/, frontend/, api/)
│   │   ├── src/modules/  # App-specific modules (e.g. example)
│   │   └── .mercato/     # Generated registries — NEVER edit
│   └── docs/             # Docusaurus documentation site
├── packages/
│   ├── shared/           # Cross-cutting utils, types, DSL, i18n, encryption, data engine
│   ├── ui/               # UI components, forms (CrudForm), data tables, backend pages
│   ├── core/             # 24 core business modules (auth, catalog, customers, sales, etc.)
│   ├── cli/              # CLI tool (generators, db commands, server)
│   ├── cache/            # Pluggable caching (memory/SQLite/Redis)
│   ├── queue/            # Background jobs (BullMQ/in-memory)
│   ├── events/           # Event bus (pub/sub, ephemeral/persistent)
│   ├── search/           # Search engine (Meilisearch fulltext, vector, tokens)
│   ├── scheduler/        # Cron/interval scheduled jobs with admin UI
│   ├── ai-assistant/     # AI chat + MCP server for Claude/GPT
│   ├── content/          # Static content pages (privacy, terms, legal)
│   ├── onboarding/       # Onboarding wizard + tenant provisioning
│   └── create-app/       # Template scaffolding for new apps
├── .ai/
│   ├── specs/            # Feature specifications (SPEC-001 through SPEC-025)
│   ├── skills/           # AI skills (spec-writing, code-review, backend-ui-design, etc.)
│   └── lessons.md        # Recurring mistakes and solutions
├── config/               # Verdaccio (local npm registry) config
├── docker/               # Docker scripts and OpenCode container
├── scripts/              # Release, clean, watch scripts
└── tests/                # Shared test helpers (renderWithProviders)
```

### Core Modules (packages/core/src/modules/)

24 modules providing the platform's business logic:

| Module | Purpose |
|--------|---------|
| **auth** | Users, roles, sessions, RBAC, 2FA |
| **customers** | People, companies, deals, activities — **reference module for CRUD patterns** |
| **catalog** | Products, categories, variants, pricing, offers |
| **sales** | Orders, quotes, invoices, payments, shipments |
| **currencies** | Multi-currency, exchange rates, dual recording |
| **workflows** | Step-based automation, event triggers, saga compensation |
| **notifications** | In-app alerts with type definitions and UI renderers |
| **dashboards** | Widget system for dashboard pages |
| **widgets** | Widget injection infrastructure |
| **query_index** | Query optimization/indexing layer |
| **entities** | Custom entities (EAV pattern) |
| **dictionaries** | Lookup tables and shared enumerations |
| **attachments** | File uploads and storage |
| **audit_logs** | Activity logging via subscribers |
| **api_keys** | API key management |
| **api_docs** | OpenAPI documentation generation |
| **configs** | Tenant-scoped system settings |
| **directory** | Organizational structure (departments, teams) |
| **feature_toggles** | Per-tenant feature flags |
| **perspectives** | Saved data views and query perspectives |
| **business_rules** | Configurable rule engine |
| **planner** | Task planning and deadlines |
| **resources** | Resource availability and allocation |

### Module File Structure

Every module follows a consistent auto-discovered layout:

```
src/modules/<module>/
├── api/<method>/<path>.ts    # API routes (auto-discovered by method)
├── backend/<path>.tsx        # Admin UI pages (→ /backend/<path>)
├── frontend/<path>.tsx       # Public pages (→ /<path>)
├── data/entities.ts          # MikroORM entities
├── data/validators.ts        # Zod validation schemas
├── data/extensions.ts        # Cross-module entity links
├── subscribers/*.ts          # Event subscribers
├── workers/*.ts              # Background job handlers
├── widgets/injection/        # Injected UI widgets
├── migrations/               # Auto-generated DB migrations
├── i18n/                     # Locale files
├── index.ts                  # Module metadata
├── acl.ts                    # RBAC feature definitions
├── setup.ts                  # Tenant initialization + role defaults
├── events.ts                 # Typed event declarations
├── search.ts                 # Search indexing config
├── di.ts                     # Awilix DI registration
├── ce.ts                     # Custom entity/field declarations
└── cli.ts                    # CLI commands
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Runtime** | Node.js 24 |
| **Framework** | Next.js 16 (App Router, React Server Components) |
| **UI** | React 19, Radix UI, Tailwind CSS 4, Lucide icons |
| **ORM** | MikroORM 6.6.2 (PostgreSQL, pgvector) |
| **Validation** | Zod 4 |
| **State/Data** | TanStack Query 5, TanStack Table 8 |
| **Search** | Meilisearch (fulltext), pgvector (vector/embeddings) |
| **Queue** | BullMQ (production), in-memory (development) |
| **Cache** | Redis / SQLite / Memory (pluggable via DI) |
| **Events** | Custom event bus with Redis pub/sub |
| **DI** | Awilix |
| **AI** | Vercel AI SDK, MCP protocol |
| **Email** | React Email + Resend |
| **Testing** | Jest 30, ts-jest, React Testing Library |
| **Linting** | ESLint 9, Next.js core-web-vitals |
| **CI/CD** | GitHub Actions (ci.yml, release.yml, canary.yml) |
| **Containers** | Docker Compose (postgres, redis, meilisearch, verdaccio, opencode) |

## Infrastructure Services (Docker Compose)

| Service | Image | Port | Purpose |
|---------|-------|------|---------|
| postgres | pgvector/pgvector:pg17 | 5432 | Database with vector extension |
| redis | redis:7-alpine | 6379 | Events, caching, queues |
| meilisearch | getmeili/meilisearch:v1.11 | 7700 | Full-text search |
| verdaccio | verdaccio/verdaccio:6 | 4873 | Local npm registry |
| opencode | Custom build | 4096 | AI assistant (MCP server) |

## Development Workflow

### Adding a New Module

1. Check the Task Router in `AGENTS.md` — read **all** matching guides
2. Use `packages/core/src/modules/customers/` as the reference CRUD module
3. Scaffold files following the auto-discovery paths above
4. Run `yarn generate` to regenerate module registries
5. Run `yarn db:generate` if entities were added, then `yarn db:migrate`
6. Run `yarn build:packages` to verify the build

### Making Changes

1. Check `.ai/specs/` for existing specifications on the module
2. Enter plan mode for non-trivial tasks (3+ steps)
3. Follow conventions from `AGENTS.md` and relevant package-level `AGENTS.md`
4. Validate: `yarn typecheck && yarn test && yarn lint`
5. Confirm the full build passes: `yarn build`

### Database Changes

- Define entities in `data/entities.ts` using MikroORM decorators
- Generate migrations: `yarn db:generate` (never hand-write migrations)
- Apply: `yarn db:migrate`
- Common columns: `id` (UUID), `created_at`, `updated_at`, `deleted_at`, `is_active`, `organization_id`, `tenant_id`

### Branch Model

- `main` — release-ready, every commit tagged and deployable
- `develop` — nightly builds, base for feature work
- Topic branches: `feat/`, `fix/`, `chore/`, `docs/`
- PRs target `develop` (except hotfixes → `main`)

## Key Conventions

- **Modules**: plural, snake_case (folders and IDs). E.g., `customers`, `api_keys`
- **JS/TS identifiers**: camelCase
- **DB tables/columns**: snake_case, plural table names
- **Event IDs**: `module.entity.action` with dots (e.g., `sales.order.created`)
- **Features (RBAC)**: `<module>.<action>` (e.g., `customers.create`)
- **Packages**: `@open-mercato/<name>` namespace
- **No `any` types** — use Zod schemas with `z.infer<typeof schema>`
- **No raw `fetch`** — use `apiCall` from `@open-mercato/ui/backend/utils/apiCall`
- **No raw `em.find`** on encrypted entities — use `findWithDecryption`
- **No hard-coded strings** — use i18n (`useT` client, `resolveTranslations` server)
- **No direct ORM relations between modules** — use FK IDs, fetch separately
- **Always filter by `organization_id`** for tenant-scoped queries
- **Validate all inputs with Zod** in `data/validators.ts`

## Specs and Lessons

- **Specifications**: `.ai/specs/SPEC-{NNN}-{YYYY-MM-DD}-{title}.md` — check before modifying any module
- **Lessons learned**: `.ai/lessons.md` — recurring mistakes and their fixes:
  1. Use `extractUndoPayload` from `@open-mercato/shared/lib/commands/undo.ts` for undo/redo
  2. Always fork EntityManager in command `buildLog()` to avoid identity-map stale snapshots
  3. Flush scalar updates before relation syncs on the same EntityManager
  4. Keep `packages/create-app/template/` in sync with `apps/mercato/src/app/` changes

## AI Skills

Available in `.ai/skills/`:

| Skill | Purpose |
|-------|---------|
| **spec-writing** | Design specifications against "Martin Fowler" standards |
| **code-review** | Review against AGENTS.md rules, security, conventions |
| **create-agents-md** | Write prescriptive AGENTS.md instruction sets |
| **backend-ui-design** | Build consistent admin UIs with @open-mercato/ui patterns |
| **skill-creator** | Scaffold new skills with proper structure |
