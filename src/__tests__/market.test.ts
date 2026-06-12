import { describe, it, expect } from "vitest";
import { renderMarketOverview } from "../ui/market.js";

describe("renderMarketOverview", () => {
	it("renders a complete HTML page", () => {
		const html = renderMarketOverview({});
		expect(html).toContain("<!DOCTYPE html>");
		expect(html).toContain("Market Overview");
	});

	it("shows 'All Markets' when no market filter", () => {
		const html = renderMarketOverview({});
		expect(html).toContain("All Markets");
	});

	it("shows market label when filter provided", () => {
		const html = renderMarketOverview({}, "us");
		expect(html).toContain("US");
	});

	it("renders indices from an array", () => {
		const html = renderMarketOverview([
			{ name: "S&amp;P 500", close: 5000, change: 50, change_pct: 1 },
		]);
		expect(html).toContain("5,000.00");
	});

	it("renders indices from nested data field", () => {
		const html = renderMarketOverview({
			indices: [
				{ name: "NASDAQ", close: 15000 },
			],
		});
		expect(html).toContain("NASDAQ");
		expect(html).toContain("15,000.00");
	});

	it("renders market status cards", () => {
		const html = renderMarketOverview({
			market_status: [
				{ market: "us", status: "open" },
				{ market: "hk", status: "closed" },
			],
		});
		expect(html).toContain("US");
		expect(html).toContain("HK");
		// 'Open' appears in the status badge for open market
		expect(html).toMatch(/badge-green.*Open/s);
	});

	it("shows empty state when no index data", () => {
		const html = renderMarketOverview({});
		expect(html).toContain("No market data available");
	});

	it("escapes HTML in market names", () => {
		const html = renderMarketOverview([
			{ name: "<script>alert(1)</script>", close: 100 },
		]);
		expect(html).toContain("&lt;script&gt;");
	});
});
