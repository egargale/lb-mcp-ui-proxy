import { describe, it, expect } from "vitest";
import { renderQuoteCard, renderSearchResults } from "../ui/quotes.js";

describe("renderQuoteCard", () => {
	it("renders a complete HTML page with the symbol", () => {
		const html = renderQuoteCard({
			symbol: "TSLA.US",
			last_done: 250.5,
			change_rate: 2.3,
			change_val: 5.6,
		});
		expect(html).toContain("<!DOCTYPE html>");
		expect(html).toContain("TSLA.US");
		expect(html).toContain("$250.50");
	});

	it("shows positive change in green (up class)", () => {
		const html = renderQuoteCard({
			symbol: "AAPL.US",
			last_done: 200,
			change_rate: 1.5,
			change_val: 3,
		});
		expect(html).toContain("up");
		expect(html).toContain("+1.50%");
	});

	it("shows negative change in red (down class)", () => {
		const html = renderQuoteCard({
			symbol: "AAPL.US",
			last_done: 200,
			change_rate: -2.1,
			change_val: -4.2,
		});
		expect(html).toContain("down");
		expect(html).toContain("-2.10%");
	});

	it("handles missing data gracefully", () => {
		const html = renderQuoteCard({});
		expect(html).toContain("N/A");
		expect(html).toContain("$0.00");
	});

	it("escapes HTML in symbol", () => {
		const html = renderQuoteCard({ symbol: '<script>alert(1)</script>' });
		// The H1 heading should have escaped content
		expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
	});

	it("renders amplitude bar when present", () => {
		const html = renderQuoteCard({ amplitude: 5.2 });
		expect(html).toContain("Amplitude");
	});

	it("omits amplitude section when absent", () => {
		const html = renderQuoteCard({ symbol: "X" });
		expect(html).not.toContain("Amplitude");
	});
});

describe("renderSearchResults", () => {
	it("renders results in a table", () => {
		const html = renderSearchResults("Tesla", [
			{ symbol: "TSLA.US", name: "Tesla Inc", exchange: "NASDAQ", type: "Stock" },
		]);
		expect(html).toContain("TSLA.US");
		expect(html).toContain("Tesla Inc");
		expect(html).toContain("NASDAQ");
		expect(html).toContain("1 result found");
	});

	it("shows empty state when no results", () => {
		const html = renderSearchResults("xyz", []);
		expect(html).toContain("No results found");
		expect(html).toContain("0 results found");
	});

	it("escapes user query in output", () => {
		const html = renderSearchResults('<img onerror="x">', []);
		expect(html).toContain("&lt;img onerror");
	});
});
