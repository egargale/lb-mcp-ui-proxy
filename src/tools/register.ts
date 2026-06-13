import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createUIResource } from "@mcp-ui/server";
import type { LongbridgePool } from "../longbridge-pool.js";
import { renderQuoteCard, renderSearchResults } from "../ui/quotes.js";
import { renderPortfolioDashboard } from "../ui/portfolio.js";
import { renderChartView } from "../ui/chart.js";
import {
	renderOrders,
	renderOrderForm,
	renderOrderConfirmation,
} from "../ui/orders.js";
import { renderOptionChain, renderAlerts } from "../ui/options.js";
import { renderDcaPlans } from "../ui/dca.js";
import { renderMarketOverview } from "../ui/market.js";

const UI_PREFIX = "ui://longbridge";

// ── Factory for simple proxy tools ───────────────────────────
// Absorbs the callBackend → render → toUI pattern into a
// declaration. Each tool specifies its backend name, URI pattern,
// and render function. The factory handles args filtering, backend
// call, resource wrapping, and URI generation.

interface ProxyToolDef {
	name: string;
	description: string;
	params: Record<string, import("zod").ZodTypeAny>;
	backend: string;
	uri: string | ((args: Record<string, unknown>) => string);
	render: (args: Record<string, unknown>, data: unknown) => string;
}

function proxyTool(
	server: McpServer,
	pool: LongbridgePool,
	toUI: (uri: string, html: string) => ReturnType<typeof createUIResource>,
	def: ProxyToolDef,
) {
	const { name, description, params, backend, uri, render } = def;
	server.tool(name, description, params, async (args) => {
		// Strip undefined values before passing to backend
		const backendArgs: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(args)) {
			if (value !== undefined) backendArgs[key] = value;
		}

		const data = await pool.call(backend, backendArgs);
		const uriStr = typeof uri === "function" ? uri(args) : uri;
		return { content: [await toUI(uriStr, render(args, data))] };
	});
}

export function registerTools(server: McpServer, pool: LongbridgePool) {
	// ── Shared helpers ─────────────────────────────────────
	const toUI = (uri: string, html: string) =>
		createUIResource({
			uri: uri as `ui://${string}`,
			content: { type: "rawHtml", htmlString: html },
			encoding: "text",
		});

	// ════════════════════════════════════════════════════════
	//  Factory tools — simple callBackend → render → toUI
	// ════════════════════════════════════════════════════════

	proxyTool(server, pool, toUI, {
		name: "lb_quote",
		description:
			"Get real-time quote for one or more securities with an interactive stock card",
		params: {
			symbol: z.string().describe("Stock symbol (e.g. TSLA.US, 700.HK)"),
		},
		backend: "get_quote",
		uri: (args) => `${UI_PREFIX}/quote/${args.symbol}`,
		render: (_args, data) =>
			renderQuoteCard(
				(Array.isArray(data) ? data[0] : data) as Record<string, unknown>,
			),
	});

	proxyTool(server, pool, toUI, {
		name: "lb_chart",
		description:
			"Get candlestick chart for a security with interactive chart widget",
		params: {
			symbol: z.string().describe("Stock symbol (e.g. TSLA.US)"),
			period: z
				.string()
				.optional()
				.describe("Period: 1m, 5m, 15m, 1d, 1w, 1m (default: 1d)"),
			count: z.number().optional().describe("Number of candles (default: 100)"),
		},
		backend: "get_candlesticks",
		uri: (args) => `${UI_PREFIX}/chart/${args.symbol}`,
		render: (args, data) =>
			renderChartView(
				args.symbol as string,
				data as any,
				(args.period as string) ?? "1d",
			),
	});

	proxyTool(server, pool, toUI, {
		name: "lb_search",
		description: "Search for securities by keyword with results list",
		params: {
			keyword: z.string().describe("Search keyword (e.g. Tesla, AAPL)"),
		},
		backend: "search_security",
		uri: (args) =>
			`${UI_PREFIX}/search/${encodeURIComponent(args.keyword as string)}`,
		render: (args, data) =>
			renderSearchResults(
				args.keyword as string,
				data as Array<Record<string, unknown>>,
			),
	});

	proxyTool(server, pool, toUI, {
		name: "lb_orders",
		description: "List current orders with table view",
		params: {
			status: z
				.string()
				.optional()
				.describe("Filter by status: submitted, filled, cancelled, rejected"),
		},
		backend: "get_orders",
		uri: `${UI_PREFIX}/orders`,
		render: (_args, data) =>
			renderOrders(data as Array<Record<string, unknown>>),
	});

	proxyTool(server, pool, toUI, {
		name: "lb_option_chain",
		description:
			"Get option chain for a security with color-coded calls and puts",
		params: {
			symbol: z.string().describe("Stock symbol (e.g. TSLA.US)"),
		},
		backend: "get_option_chain",
		uri: (args) => `${UI_PREFIX}/options/${args.symbol}`,
		render: (args, data) =>
			renderOptionChain(
				args.symbol as string,
				data as Array<Record<string, unknown>>,
			),
	});

	proxyTool(server, pool, toUI, {
		name: "lb_alerts",
		description: "List and manage price alerts with toggle switches",
		params: {},
		backend: "get_alerts",
		uri: `${UI_PREFIX}/alerts`,
		render: (_args, data) =>
			renderAlerts(data as Array<Record<string, unknown>>),
	});

	proxyTool(server, pool, toUI, {
		name: "lb_market_overview",
		description: "Get market overview with key indices and market status",
		params: {
			market: z
				.string()
				.optional()
				.describe("Market: us, hk, all (default: all)"),
		},
		backend: "get_market_status",
		uri: (args) => `${UI_PREFIX}/market${args.market ? `/${args.market}` : ""}`,
		render: (args, data) => renderMarketOverview(data, args.market as string),
	});

	// ════════════════════════════════════════════════════════
	//  Deviators — hand-written handlers
	// ════════════════════════════════════════════════════════

	// ── Portfolio ──────────────────────────────────────────
	// Two backend calls: account summary + positions
	server.tool(
		"lb_portfolio",
		"Get portfolio summary with dashboard showing positions, P&L, and account value",
		{
			currency: z
				.string()
				.optional()
				.describe("Currency filter (e.g. USD, HKD)"),
		},
		async ({ currency }) => {
			const params: Record<string, unknown> = {};
			if (currency) params.currency = currency;
			const data = (await pool.call("get_account_summary", params)) as Record<
				string,
				unknown
			>;
			data.positions = (await pool.call("get_positions", params)) as Array<
				Record<string, unknown>
			>;
			return {
				content: [
					await toUI(`${UI_PREFIX}/portfolio`, renderPortfolioDashboard(data)),
				],
			};
		},
	);

	// ── Place Order ──────────────────────────────────────────
	// Conditional form/submit paths with custom error handling
	server.tool(
		"lb_place_order",
		"Place an order with interactive order form (or direct params). Shows confirmation UI.",
		{
			symbol: z.string().optional().describe("Stock symbol (e.g. TSLA.US)"),
			side: z.string().optional().describe("buy or sell"),
			type: z.string().optional().describe("market or limit"),
			price: z
				.number()
				.optional()
				.describe("Limit price (required for limit orders)"),
			quantity: z.number().optional().describe("Number of shares"),
			_showForm: z
				.boolean()
				.optional()
				.describe("Set to true to show the interactive order form"),
		},
		async ({ symbol, side, type, price, quantity, _showForm }) => {
			// Form path: no backend call needed
			if (_showForm) {
				return {
					content: [
						await toUI(
							`${UI_PREFIX}/order/new`,
							renderOrderForm({
								symbol,
								side,
								order_type: type,
								price,
								quantity,
							}),
						),
					],
				};
			}

			const params: Record<string, unknown> = {};
			if (symbol) params.symbol = symbol;
			if (side) params.side = side;
			if (type) params.type = type;
			if (price) params.price = price;
			if (quantity) params.quantity = quantity;

			try {
				const data = (await pool.call("place_order", params)) as Record<
					string,
					unknown
				>;
				return {
					content: [
						await toUI(
							`${UI_PREFIX}/order/result/${Date.now()}`,
							renderOrderConfirmation(data),
						),
					],
				};
			} catch (err) {
				return {
					content: [
						{
							type: "text",
							text: `Order failed: ${err instanceof Error ? err.message : String(err)}`,
						},
					],
					isError: true,
				};
			}
		},
	);

	// ── DCA Plans ───────────────────────────────────────────
	// Empty-check bypass: returns plain text when no plans exist
	server.tool(
		"lb_dca_plans",
		"List dollar-cost averaging plans with progress dashboard",
		{},
		async () => {
			const data = (await pool.call("get_dca_plans", {})) as Array<
				Record<string, unknown>
			>;

			if (!Array.isArray(data) || data.length === 0) {
				return { content: [{ type: "text", text: "No DCA plans found." }] };
			}

			return {
				content: [await toUI(`${UI_PREFIX}/dca`, renderDcaPlans(data))],
			};
		},
	);
}
