import { describe, it, expect } from "vitest";
import { renderDcaPlans } from "../ui/dca.js";

describe("renderDcaPlans", () => {
	it("renders plans with symbol and amounts", () => {
		const html = renderDcaPlans([
			{
				symbol: "TSLA.US",
				amount: 500,
				frequency: "weekly",
				status: "active",
				total_invested: 5000,
				total_market_value: 6000,
			},
		]);
		expect(html).toContain("TSLA.US");
		expect(html).toContain("$500.00");
		expect(html).toContain("weekly");
		expect(html).toContain("1 plan");
	});

	it("highlights positive P&L in green", () => {
		const html = renderDcaPlans([
			{
				symbol: "X",
				total_invested: 1000,
				total_market_value: 1200,
			},
		]);
		expect(html).toContain("#22c55e"); // green
	});

	it("highlights negative P&L in red", () => {
		const html = renderDcaPlans([
			{
				symbol: "X",
				total_invested: 1000,
				total_market_value: 800,
			},
		]);
		expect(html).toContain("#ef4444"); // red
	});

	it("shows next run date when present", () => {
		const html = renderDcaPlans([
			{ symbol: "X", next_run_date: "2025-02-01" },
		]);
		expect(html).toContain("Next: 2025-02-01");
	});

	it("handles alternative field names", () => {
		const html = renderDcaPlans([
			{
				security: "AAPL.US",
				investment_amount: 200,
				total_value: 3000,
			},
		]);
		expect(html).toContain("AAPL.US");
		expect(html).toContain("$200.00");
	});
});
