import { describe, it, expect } from "vitest";
import { renderOptionChain, renderAlerts } from "../ui/options.js";

describe("renderOptionChain", () => {
	it("renders calls and puts sections", () => {
		const html = renderOptionChain("TSLA.US", [
			{ option_type: "call", strike_price: 250, last_price: 10 },
			{ option_type: "put", strike_price: 250, last_price: 5 },
		]);
		expect(html).toContain("TSLA.US");
		expect(html).toContain("1 Calls");
		expect(html).toContain("1 Puts");
	});

	it("renders empty tables when no options of one type", () => {
		const html = renderOptionChain("X", [
			{ option_type: "call", strike_price: 100 },
		]);
		expect(html).toContain("1 Calls");
		expect(html).toContain("No options");
	});
});

describe("renderAlerts", () => {
	it("renders alerts with symbols and thresholds", () => {
		const html = renderAlerts([
			{ symbol: "TSLA.US", threshold: 300, status: "active" },
		]);
		expect(html).toContain("TSLA.US");
		expect(html).toContain("$300.00");
		expect(html).toContain("1 active");
	});

	it("shows empty state when no alerts", () => {
		const html = renderAlerts([]);
		expect(html).toContain("No alerts configured");
	});

	it("counts active vs triggered correctly", () => {
		const html = renderAlerts([
			{ symbol: "A", status: "active" },
			{ symbol: "B", status: "triggered" },
		]);
		expect(html).toContain("1 active");
		expect(html).toContain("2 total");
	});
});
