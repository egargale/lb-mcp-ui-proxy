# CONTEXT.md

Domain language and concepts for the **lb-mcp-ui-proxy** project.

## Core concepts

- **MCP (Model Context Protocol):** A JSON-RPC-based protocol for AI agents to discover and call tools. Uses the Streamable HTTP transport — a single `POST /mcp` endpoint that supports session management via `mcp-session-id` headers.
- **MCP host:** The AI agent application (Goose, Claude Desktop, etc.) that connects to MCP servers and renders their outputs.
- **MCP server:** Exposes tools and resources that MCP hosts can call. This project is *both* an MCP server (to the host) and an MCP client (to Longbridge).
- **MCP-UI:** A specification for returning rich HTML resources from MCP tools using `ui://` URIs. The host renders these as embedded web views instead of plain text.
- **UI resource:** An HTML document returned via `createUIResource()` from `@mcp-ui/server`. Each tool produces one UI resource per call, identified by a unique `ui://longbridge/...` URI.
- **Longbridge:** A financial services platform with an OpenAPI. Their MCP server exposes stock market data and trading tools as MCP tool calls.
- **Proxy pattern:** This server sits between the MCP host and Longbridge. It intercepts tool calls, forwards them to Longbridge, transforms the JSON responses into HTML, and returns them as UI resources.

## Tool naming convention

- **Proxy tools** (exposed to the MCP host) are prefixed with `lb_`: `lb_quote`, `lb_chart`, `lb_orders`, etc.
- **Backend tools** (called on Longbridge) use snake_case without prefix: `get_quote`, `get_candlesticks`, `get_orders`, etc.
- The mapping is defined in `src/tools/register.ts` — simple tools use the `proxyTool()` factory (a declarative descriptor), while deviating tools (multi-backend, conditional paths, empty-check bypasses) are hand-written.

## Data flow

1. **Host → Proxy:** MCP host calls an `lb_*` tool via Streamable HTTP `POST /mcp`.
2. **Proxy → Longbridge:** `LongbridgePool.call()` checks out a `LongbridgeClient` from the shared pool (creating one lazily if needed), and calls the corresponding backend tool.
3. **Transform:** The proxy parses the JSON text response from Longbridge and passes it to the matching UI renderer function.
4. **Renderer → HTML:** A `render*()` function in `src/ui/` builds a self-contained HTML page using the shared `STYLES` CSS and `htmlPage()` wrapper.
5. **Proxy → Host:** The HTML is wrapped in a `ui://` resource via `createUIResource()` and returned to the host for rendering.

## Session management

- The proxy uses a shared `LongbridgePool` that manages a pool of `LongbridgeClient` instances. Connections are created lazily, reused across tool calls, and evicted after an idle timeout (default 30s).
- On connection errors (`ECONNREFUSED`, `ECONNRESET`, etc.), the pool discards the broken client, creates a fresh one, and retries the call once.
- The pool caps active connections (default 10) and fails fast when exhausted.
- On the host-facing side, the proxy maintains session state via `StreamableHTTPServerTransport` with UUID-based session IDs stored in an in-memory `Map`.
- Each host session gets its own `McpServer` instance with all 11 tools registered, all sharing the same pool.
- The pool is closed gracefully on `SIGTERM`/`SIGINT`.

## UI architecture

- **Dark theme only:** All UIs use a Slate dark palette (`#0f172a` base, `#1e293b` cards, `#334155` borders).
- **Self-contained HTML:** Each renderer produces a complete `<!DOCTYPE html>` document — no external CSS or JS dependencies.
- **Canvas charts:** The candlestick chart (`src/ui/chart.ts`) uses a `<canvas>` element with a custom drawing script. No chart libraries.
- **Formatting helpers:** `src/ui/styles.ts` exports `formatCurrency`, `formatNumber`, `formatPercent`, `pnlClass`, `arrow` — used consistently across all renderers.
- **Color conventions:** Green (`#22c55e`) = positive/gain, Red (`#ef4444`) = negative/loss, Blue (`#60a5fa`) = neutral/info.

## Configuration

All configuration is via environment variables (see `src/config.ts`):

- `PORT` — listen port (default `3456`)
- `LONGBRIDGE_MCP_URL` — Longbridge MCP server URL
- `LONGBRIDGE_TOKEN` — Bearer token for authentication
- `LOG_LEVEL` — verbosity (`debug`, `info`, `warn`, `error`)

## File organization

```
src/
├── index.ts               # Server entry, Express setup, MCP endpoint, pool lifecycle
├── config.ts              # Config loader (env vars → typed Config)
├── longbridge-client.ts   # MCP client for Longbridge backend
├── longbridge-pool.ts     # Connection pool (lazy, reuse, auto-reconnect, idle eviction)
├── tools/
│   └── register.ts        # proxyTool() factory + 11 tool definitions (7 factory, 3 deviators)
└── ui/
    ├── styles.ts           # CSS, HTML wrapper, format helpers
    ├── quotes.ts           # lb_quote, lb_search renderers
    ├── chart.ts            # lb_chart renderer (canvas candlesticks)
    ├── portfolio.ts        # lb_portfolio renderer
    ├── orders.ts           # lb_orders, lb_place_order renderers
    ├── options.ts          # lb_option_chain, lb_alerts renderers
    └── dca.ts              # lb_dca_plans renderer
```

## Key terms

| Term | Meaning |
|---|---|
| Proxy tool | An `lb_*` tool exposed to MCP hosts |
| Backend tool | A Longbridge MCP tool called internally |
| UI resource | A `ui://` HTML document returned to the host |
| Renderer | A `render*()` function that turns JSON data into HTML |
| Session | A Streamable HTTP session between host and proxy, tracked by UUID |
| Pool | A `LongbridgePool` instance — shared across all sessions, manages client lifecycle |
| Client | A `LongbridgeClient` instance — created lazily by the pool, reused across calls, evicted when idle |
