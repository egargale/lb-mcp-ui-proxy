import { describe, it, expect } from "vitest";
import { renderChartView } from "../ui/chart.js";

describe("renderChartView", () => {
	it("renders a canvas element for the chart", () => {
		const html = renderChartView("TSLA.US", [], "1d");
		expect(html).toContain("<!DOCTYPE html>");
		expect(html).toContain("candlestickCanvas");
	});

	it("shows symbol and period in header", () => {
		const html = renderChartView("AAPL.US", [], "1w");
		expect(html).toContain("AAPL.US");
		expect(html).toContain("1w");
	});

	it("renders stats when candles exist", () => {
		const html = renderChartView("X", [
			{ open: 100, high: 110, low: 95, close: 105, volume: 1000 },
		], "1d");
		expect(html).toContain("Latest Close");
		expect(html).toContain("Period High");
		expect(html).toContain("Period Low");
	});

	it("omits stats when no candles", () => {
		const html = renderChartView("X", [], "1d");
		expect(html).not.toContain("Latest Close");
	});

	it("escapes HTML in symbol", () => {
		const html = renderChartView('<script>x</script>', [], '1d');
		// The heading should contain escaped content
		expect(html).toContain('&lt;script&gt;x&lt;/script&gt;');
	});
});
