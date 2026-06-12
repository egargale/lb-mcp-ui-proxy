# Onboarding Guide: lb-mcp-ui-proxy

## Project Overview

**lb-mcp-ui-proxy** is an MCP (Model Context Protocol) proxy server that wraps the [Longbridge OpenAPI MCP server](https://openapi.longbridge.com/mcp) and transforms its plain JSON responses into rich, interactive HTML dashboards — stock cards, candlestick charts, portfolio views, order forms, option chains, and more.

| | |
|---|---|
| **Languages** | TypeScript |
| **Frameworks** | Express, Vitest, Docker, Zod |
| **Entry point** | `src/index.ts` |
| **Default port** | 3456 |
| **Test count** | 82 tests |

The server uses the [MCP-UI](https://github.com/nicepkg/mcp-ui) specification so any MCP host that renders `ui://` resources (Goose, Claude Desktop, etc.) gets visual UIs instead of raw JSON.

---

## Architecture Layers

The codebase is organized into 6 distinct layers:

### 1. Entry & Core (3 files)
Server bootstrap, environment configuration, and the Longbridge MCP client that connects the proxy to the upstream MCP server.

### 2. MCP Tool Registration (1 file)
Registers Longbridge MCP tools with the proxy server and wires each tool to its corresponding UI renderer.

### 3. UI Rendering (9 files)
HTML view renderers that transform Longbridge API responses into styled, interactive financial dashboards covering charts, quotes, portfolio, orders, options, DCA plans, and market overview.

### 4. Test Suite (9 files)
Vitest test suites covering each UI renderer and shared utility module, validating HTML output structure and formatting logic.

### 5. Infrastructure & Configuration (8 files)
Docker build stages for containerized deployment, TypeScript and Node project configuration, environment variable templates, and tooling settings.

### 6. Documentation (6 files)
Project documentation including README, domain language reference, agent configuration, and agent guidance docs.

**Dependency flow:** Entry/Core -> Tool Registration -> UI Rendering. Tests import from UI. Infrastructure deploys the entry point.

---

## Key Concepts

- **MCP (Model Context Protocol):** A protocol for AI agents to interact with tools. This server uses the Streamable HTTP transport, exposing tools over `POST /mcp`.
- **MCP-UI:** A specification for returning HTML resources (`ui://` URIs) from MCP tools, enabling visual dashboards instead of raw JSON.
- **Proxy pattern:** The server sits between an MCP host and the real Longbridge API, intercepting tool calls and wrapping responses in HTML.
- **Per-session clients:** Each MCP session gets its own `LongbridgeClient` instance for isolation.
- **Shared UI primitives:** `utils.ts` (formatting) and `styles.ts` (CSS/layout) are imported by every renderer — they define the visual language.
- **Tool registration hub:** `register.ts` has the highest fan-out (imports all renderers + client), acting as the composition root.

---

## Guided Tour

Follow these steps to understand the codebase from top to bottom:

### Step 1: Project Overview
Read `README.md` to understand the project's purpose, architecture diagram, and how the proxy pattern works.

### Step 2: Application Entry Point
`src/index.ts` bootstraps the Express HTTP server, sets up the MCP endpoint at `/mcp`, and registers all tools. This is the runtime spine.

### Step 3: Configuration and Environment
`src/config.ts` loads runtime settings from environment variables. `.env.example` documents the four required variables (PORT, LONGBRIDGE_MCP_URL, LONGBRIDGE_TOKEN, LOG_LEVEL).

### Step 4: Longbridge MCP Client
`src/longbridge-client.ts` wraps the upstream Longbridge MCP server connection using Streamable HTTP with Bearer token auth. Every piece of market data flows through this client.

### Step 5: Tool Registration Hub
`src/tools/register.ts` is the central wiring point — it imports the client and all seven UI renderer modules, pairing each Longbridge API call with its HTML renderer.

### Step 6: Shared UI Utilities and Styles
`src/ui/utils.ts` provides formatting functions (currency, numbers, HTML escaping). `src/ui/styles.ts` provides shared CSS and the `htmlPage` wrapper used by all renderers.

### Step 7: Chart and Quote Renderers
`src/ui/chart.ts` (candlestick charts) and `src/ui/quotes.ts` (stock quote cards) demonstrate the core rendering pattern.

### Step 8: Portfolio and Orders Renderers
`src/ui/portfolio.ts` (P&L dashboard) and `src/ui/orders.ts` (order forms) show more complex interactive UIs.

### Step 9: Options, Market, and DCA Renderers
`src/ui/options.ts` (option chains), `src/ui/market.ts` (market overview), and `src/ui/dca.ts` (DCA plans) complete the renderer set.

### Step 10: Domain Context
`CONTEXT.md` explains the design decisions and architecture. `AGENTS.md` defines engineering conventions.

### Step 11: Containerization
`Dockerfile` uses a multi-stage build: builder compiles TypeScript, runner produces a minimal production image.

### Step 12: Test Suite
Test files in `src/__tests__/` cover each renderer and shared utility. 82 tests total.

---

## File Map

### Entry & Core
| File | Purpose |
|---|---|
| `src/index.ts` | Express server bootstrap, MCP endpoint, per-session management |
| `src/config.ts` | Environment variable loader with defaults |
| `src/longbridge-client.ts` | MCP client wrapper for Longbridge API |

### Tool Registration
| File | Purpose |
|---|---|
| `src/tools/register.ts` | Wires MCP tool handlers to UI renderers |

### UI Rendering
| File | Purpose |
|---|---|
| `src/ui/utils.ts` | Shared formatting (currency, numbers, HTML escaping) |
| `src/ui/styles.ts` | Shared CSS and `htmlPage` wrapper |
| `src/ui/chart.ts` | Candlestick chart renderer |
| `src/ui/quotes.ts` | Stock quote card renderer |
| `src/ui/portfolio.ts` | Portfolio dashboard with P&L |
| `src/ui/orders.ts` | Order list and order form renderer |
| `src/ui/options.ts` | Option chain renderer with Greeks |
| `src/ui/market.ts` | Market overview dashboard |
| `src/ui/dca.ts` | DCA plans dashboard |

### Tests
| File | Purpose |
|---|---|
| `src/__tests__/utils.test.ts` | Utility function tests |
| `src/__tests__/styles.test.ts` | Styles module tests |
| `src/__tests__/chart.test.ts` | Chart renderer tests |
| `src/__tests__/quotes.test.ts` | Quotes renderer tests |
| `src/__tests__/portfolio.test.ts` | Portfolio renderer tests |
| `src/__tests__/orders.test.ts` | Orders renderer tests |
| `src/__tests__/options.test.ts` | Options renderer tests |
| `src/__tests__/market.test.ts` | Market renderer tests |
| `src/__tests__/dca.test.ts` | DCA renderer tests |

### Infrastructure & Configuration
| File | Purpose |
|---|---|
| `Dockerfile` | Multi-stage Docker build |
| `.env.example` | Environment variable template |
| `package.json` | Node.js project manifest |
| `tsconfig.json` | TypeScript configuration |

### Documentation
| File | Purpose |
|---|---|
| `README.md` | Project overview and getting started |
| `CONTEXT.md` | Domain language reference and architecture |
| `AGENTS.md` | Agent skill configuration |
| `docs/agents/domain.md` | Domain documentation conventions |
| `docs/agents/issue-tracker.md` | GitHub issue tracker conventions |
| `docs/agents/triage-labels.md` | Triage label mappings |

---

## Complexity Hotspots

These files have the highest complexity and should be approached carefully:

| File | Complexity | Why |
|---|---|---|
| `src/ui/chart.ts` | **complex** | Canvas-based candlestick chart with volume bars, price grid, and conditional stats panel (~175 lines) |
| `src/ui/options.ts` | **complex** | Option chain tables with call/put filtering, Greeks columns, and alert toggles |
| `src/ui/orders.ts` | **complex** | Order forms, order lists with status badges, and confirmation views |

When modifying these files, note that they all depend on the shared `utils.ts` and `styles.ts` modules — changes to shared formatting or CSS will cascade to all renderers.

---

## Getting Started

```bash
# Install dependencies
npm install

# Set your Longbridge token
export LONGBRIDGE_TOKEN="your_token_here"

# Run in dev mode (auto-restart on changes)
npm run dev

# Run tests
npm test
```

The server starts on `http://localhost:3456`. Connect an MCP host to `POST /mcp` to use the tools.
