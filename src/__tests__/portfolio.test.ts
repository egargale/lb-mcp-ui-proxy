import { describe, it, expect } from "vitest";
import { renderPortfolioDashboard } from "../ui/portfolio.js";

describe("renderPortfolioDashboard", () => {
	it("renders total portfolio value", () => {
		const html = renderPortfolioDashboard({
			total_market_value: 100000,
			total_pl: 5000,
			total_pl_ratio: 5.2,
		});
		expect(html).toContain("$100,000.00");
		expect(html).toContain("$5,000.00");
		expect(html).toContain("+5.20%");
	});

	it("renders positions table when positions exist", () => {
		const html = renderPortfolioDashboard({
			positions: [
				{
					symbol: "TSLA.US",
					name: "Tesla",
					quantity: 10,
					current_price: 250,
					market_value: 2500,
					pl: 500,
					pl_ratio: 25,
				},
			],
		});
		expect(html).toContain("TSLA.US");
		expect(html).toContain("Positions (1)");
	});

	it("shows empty state when no positions", () => {
		const html = renderPortfolioDashboard({ positions: [] });
		expect(html).toContain("No positions found");
	});

	it("renders day P&L when present", () => {
		const html = renderPortfolioDashboard({
			day_pl: 200,
			day_pl_ratio: 0.5,
		});
		expect(html).toContain("Day P&L");
	});

	it("omits day P&L when absent", () => {
		const html = renderPortfolioDashboard({});
		expect(html).not.toContain("Day P&L");
	});

	it("renders cash and buying power", () => {
		const html = renderPortfolioDashboard({
			cash: 5000,
			buying_power: 10000,
		});
		expect(html).toContain("Cash");
		expect(html).toContain("Buying Power");
		expect(html).toContain("$10,000.00");
	});
});
