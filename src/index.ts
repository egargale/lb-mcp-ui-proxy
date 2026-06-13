import express from "express";
import cors from "cors";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { randomUUID } from "crypto";
import { loadConfig } from "./config.js";
import { LongbridgePool } from "./longbridge-pool.js";
import { registerTools } from "./tools/register.js";

// ── Load configuration ─────────────────────────────────────
const config = loadConfig();

// ── Shared Longbridge connection pool ───────────────────────
const pool = new LongbridgePool({
	mcpUrl: config.longbridgeMcpUrl,
	bearerToken: config.longbridgeToken,
});

// ── Session transport store ─────────────────────────────────
const transports = new Map<string, StreamableHTTPServerTransport>();

// ── Create Express app ──────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json());

// Health check
app.get("/health", (_req, res) => {
	res.json({
		status: "ok",
		version: "0.1.0",
		longbridgeUrl: config.longbridgeMcpUrl,
		hasToken: !!config.longbridgeToken,
		toolsRegistered: 11,
	});
});

// ── MCP Streamable HTTP endpoint ────────────────────────────
app.post("/mcp", async (req, res) => {
	const sessionId = req.headers["mcp-session-id"] as string | undefined;

	let transport: StreamableHTTPServerTransport;

	if (sessionId && transports.has(sessionId)) {
		// Reuse existing session transport
		transport = transports.get(sessionId)!;
	} else if (!sessionId && isInitializeRequest(req.body)) {
		// New session initialization
		transport = new StreamableHTTPServerTransport({
			sessionIdGenerator: () => randomUUID(),
			onsessioninitialized: (sid) => {
				transports.set(sid, transport);
				console.log(`[MCP] Session initialized: ${sid}`);
			},
		});

		transport.onclose = () => {
			console.log(`[MCP] Session closed: ${transport.sessionId}`);
			if (transport.sessionId) {
				transports.delete(transport.sessionId);
			}
		};

		// Create a fresh MCP server instance for this session
		const server = new McpServer({
			name: "Longbridge MCP-UI Proxy",
			version: "0.1.0",
		});

		// Register all UI-enhanced tools (shared pool)
		registerTools(server, pool);

		// Connect the server to this session's transport
		await server.connect(transport);
	} else {
		return res.status(400).json({
			error: {
				message:
					"Bad Request: No valid session ID provided. Initialize first with an MCP initialize request.",
			},
		});
	}

	// Forward the incoming request to the transport for handling
	await transport.handleRequest(req, res, req.body);
});

// ── Graceful shutdown ───────────────────────────────────────
process.on("SIGTERM", async () => {
	console.log("[Server] SIGTERM received, closing pool…");
	await pool.close();
	process.exit(0);
});
process.on("SIGINT", async () => {
	console.log("[Server] SIGINT received, closing pool…");
	await pool.close();
	process.exit(0);
});

// ── Start server ────────────────────────────────────────────
app.listen(config.port, () => {
	console.log(`
╔════════════════════════════════════════════════════╗
║           Longbridge MCP-UI Proxy v0.1.0          ║
╠════════════════════════════════════════════════════╣
║  Status:   Running                                ║
║  MCP URL:  http://localhost:${config.port}/mcp          ║
║  Backend:  ${config.longbridgeMcpUrl}    ║
║  Auth:     ${config.longbridgeToken ? "✅ Token configured" : "⚠️  No token set (use LONGBRIDGE_TOKEN)"}  ║
║                                                   ║
║  11 UI-enhanced tools registered:                 ║
║  • lb_quote       • lb_chart       • lb_portfolio ║
║  • lb_search      • lb_orders      • lb_place_order║
║  • lb_option_chain• lb_alerts      • lb_market_overview║
║  • lb_dca_plans                                    ║
╚════════════════════════════════════════════════════╝
  `);
});
