import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createUIResource } from "@mcp-ui/server";
import { LongbridgeClient } from "../longbridge-client.js";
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

export function registerTools(
	server: McpServer,
	longbridgeMcpUrl: string,
	longbridgeToken: string,
) {
	// ── Deep seam: one-shot backend call ─────────────────────
	// No lifecycle management in callers — connect/parse/close
	// is absorbed into LongbridgeClient.call().
	const callBackend = (tool: string, args: Record<string, unknown>) =>
		LongbridgeClient.call(longbridgeMcpUrl, longbridgeToken, tool, args);

	// ── Wrap rendered HTML into a UI resource ─────────────────
	const toUI = (uri: string, html: string) =>
		createUIResource({
			uri: uri as `ui://${string}`,
			content: { type: "rawHtml", htmlString: html },
			encoding: "text",
		});

	// ── Quote ──────────────────────────────────────────────
	server.tool(
		"lb_quote",
		"Get real-time quote for one or more securities with an interactive stock card",
		{ symbol: z.string().describe("Stock symbol (e.g. TSLA.US, 700.HK)") },
		async ({ symbol }) => {
			const data = await callBackend("get_quote", { symbol });
			const quote = (Array.isArray(data) ? data[0] : data) as Record<
				string,
				unknown
			>;
			return {
				content: [
					await toUI(`${UI_PREFIX}/quote/${symbol}`, renderQuoteCard(quote)),
				],
			};
		},
	);

	// ── Candlesticks / Chart ──────────────────────────────
	server.tool(
		"lb_chart",
		"Get candlestick chart for a security with interactive chart widget",
		{
			symbol: z.string().describe("Stock symbol (e.g. TSLA.US)"),
			period: z
				.string()
				.optional()
				.describe("Period: 1m, 5m, 15m, 1d, 1w, 1m (default: 1d)"),
			count: z.number().optional().describe("Number of candles (default: 100)"),
		},
		async ({ symbol, period, count }) => {
			const params: Record<string, unknown> = { symbol };
			if (period) params.period = period;
			if (count) params.count = count;
			const data = (await callBackend("get_candlesticks", params)) as Array<
				Record<string, unknown>
			>;
			return {
				content: [
					await toUI(
						`${UI_PREFIX}/chart/${symbol}`,
						renderChartView(symbol, data as any, period ?? "1d"),
					),
				],
			};
		},
	);

	// ── Portfolio ──────────────────────────────────────────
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
			const data = (await callBackend("get_account_summary", params)) as Record<
				string,
				unknown
			>;
			data.positions = (await callBackend("get_positions", params)) as Array<
				Record<string, unknown>
			>;
			return {
				content: [
					await toUI(`${UI_PREFIX}/portfolio`, renderPortfolioDashboard(data)),
				],
			};
		},
	);

	// ── Search ──────────────────────────────────────────────
	server.tool(
		"lb_search",
		"Search for securities by keyword with results list",
		{ keyword: z.string().describe("Search keyword (e.g. Tesla, AAPL)") },
		async ({ keyword }) => {
			const data = (await callBackend("search_security", {
				keyword,
			})) as Array<Record<string, unknown>>;
			return {
				content: [
					await toUI(
						`${UI_PREFIX}/search/${encodeURIComponent(keyword)}`,
						renderSearchResults(keyword, data),
					),
				],
			};
		},
	);

	// ── Orders ──────────────────────────────────────────────
	server.tool(
		"lb_orders",
		"List current orders with table view",
		{
			status: z
				.string()
				.optional()
				.describe("Filter by status: submitted, filled, cancelled, rejected"),
		},
		async ({ status }) => {
			const params: Record<string, unknown> = {};
			if (status) params.status = status;
			const data = (await callBackend("get_orders", params)) as Array<
				Record<string, unknown>
			>;
			return {
				content: [await toUI(`${UI_PREFIX}/orders`, renderOrders(data))],
			};
		},
	);

	// ── Place Order ──────────────────────────────────────────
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
				const data = (await callBackend("place_order", params)) as Record<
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

	// ── Option Chain ────────────────────────────────────────
	server.tool(
		"lb_option_chain",
		"Get option chain for a security with color-coded calls and puts",
		{ symbol: z.string().describe("Stock symbol (e.g. TSLA.US)") },
		async ({ symbol }) => {
			const data = (await callBackend("get_option_chain", { symbol })) as Array<
				Record<string, unknown>
			>;
			return {
				content: [
					await toUI(
						`${UI_PREFIX}/options/${symbol}`,
						renderOptionChain(symbol, data),
					),
				],
			};
		},
	);

	// ── Alerts ──────────────────────────────────────────────
	server.tool(
		"lb_alerts",
		"List and manage price alerts with toggle switches",
		{},
		async () => {
			const data = (await callBackend("get_alerts", {})) as Array<
				Record<string, unknown>
			>;
			return {
				content: [await toUI(`${UI_PREFIX}/alerts`, renderAlerts(data))],
			};
		},
	);

	// ── Market Overview ──────────────────────────────────────
	server.tool(
		"lb_market_overview",
		"Get market overview with key indices and market status",
		{
			market: z
				.string()
				.optional()
				.describe("Market: us, hk, all (default: all)"),
		},
		async ({ market }) => {
			const params: Record<string, unknown> = {};
			if (market) params.market = market;
			const data = await callBackend("get_market_status", params);
			return {
				content: [
					await toUI(
						`${UI_PREFIX}/market${market ? `/${market}` : ""}`,
						renderMarketOverview(data, market),
					),
				],
			};
		},
	);

	// ── DCA Plans ───────────────────────────────────────────
	server.tool(
		"lb_dca_plans",
		"List dollar-cost averaging plans with progress dashboard",
		{},
		async () => {
			const data = (await callBackend("get_dca_plans", {})) as Array<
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
