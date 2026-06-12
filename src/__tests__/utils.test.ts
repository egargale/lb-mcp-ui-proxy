import { describe, it, expect } from "vitest";
import {
	formatCurrency,
	formatNumber,
	formatPercent,
	pnlClass,
	arrow,
	truncate,
	escapeHtml,
} from "../ui/utils.js";

// ── formatCurrency ────────────────────────────────────────

describe("formatCurrency", () => {
	it("formats a number with dollar sign and 2 decimals", () => {
		expect(formatCurrency(1234.5)).toBe("$1,234.50");
	});

	it("formats zero", () => {
		expect(formatCurrency(0)).toBe("$0.00");
	});

	it("formats negative values", () => {
		expect(formatCurrency(-99.9)).toBe("$-99.90");
	});

	it("parses string input", () => {
		expect(formatCurrency("42")).toBe("$42.00");
	});

	it("handles null/undefined as zero", () => {
		expect(formatCurrency(null)).toBe("$0.00");
		expect(formatCurrency(undefined)).toBe("$0.00");
	});

	it("respects custom decimal places", () => {
		expect(formatCurrency(1000, 0)).toBe("$1,000");
		expect(formatCurrency(1.234, 3)).toBe("$1.234");
	});
});

// ── formatNumber ──────────────────────────────────────────

describe("formatNumber", () => {
	it("formats with locale separators", () => {
		expect(formatNumber(1000000)).toBe("1,000,000");
	});

	it("parses strings", () => {
		expect(formatNumber("5000")).toBe("5,000");
	});

	it("handles null as zero", () => {
		expect(formatNumber(null)).toBe("0");
	});
});

// ── formatPercent ─────────────────────────────────────────

describe("formatPercent", () => {
	it("formats positive with plus sign", () => {
		expect(formatPercent(5.1)).toBe("+5.10%");
	});

	it("formats negative without plus sign", () => {
		expect(formatPercent(-3.2)).toBe("-3.20%");
	});

	it("formats zero with plus sign", () => {
		expect(formatPercent(0)).toBe("+0.00%");
	});

	it("parses strings", () => {
		expect(formatPercent("2.5")).toBe("+2.50%");
	});

	it("respects custom decimal places", () => {
		expect(formatPercent(1.5, 1)).toBe("+1.5%");
	});
});

// ── pnlClass ──────────────────────────────────────────────

describe("pnlClass", () => {
	it("returns 'up' for positive", () => {
		expect(pnlClass(1)).toBe("up");
	});

	it("returns 'down' for negative", () => {
		expect(pnlClass(-0.01)).toBe("down");
	});

	it("returns 'neutral' for zero", () => {
		expect(pnlClass(0)).toBe("neutral");
	});

	it("parses strings", () => {
		expect(pnlClass("5")).toBe("up");
	});

	it("treats null as neutral", () => {
		expect(pnlClass(null)).toBe("neutral");
	});
});

// ── arrow ─────────────────────────────────────────────────

describe("arrow", () => {
	it("returns ▲ for positive", () => {
		expect(arrow(1)).toBe("▲");
	});

	it("returns ▼ for negative", () => {
		expect(arrow(-1)).toBe("▼");
	});

	it("returns – for zero", () => {
		expect(arrow(0)).toBe("–");
	});

	it("parses strings", () => {
		expect(arrow("3")).toBe("▲");
	});
});

// ── truncate ──────────────────────────────────────────────

describe("truncate", () => {
	it("returns string unchanged if under max length", () => {
		expect(truncate("hello", 10)).toBe("hello");
	});

	it("truncates and appends ellipsis", () => {
		expect(truncate("hello world", 5)).toBe("hello…");
	});

	it("handles exact length", () => {
		expect(truncate("hello", 5)).toBe("hello");
	});
});

// ── escapeHtml ────────────────────────────────────────────

describe("escapeHtml", () => {
	it("escapes ampersands", () => {
		expect(escapeHtml("a&b")).toBe("a&amp;b");
	});

	it("escapes angle brackets", () => {
		expect(escapeHtml("<div>")).toBe("&lt;div&gt;");
	});

	it("escapes double quotes", () => {
		expect(escapeHtml('say "hi"')).toBe("say &quot;hi&quot;");
	});

	it("returns plain text unchanged", () => {
		expect(escapeHtml("hello world")).toBe("hello world");
	});

	it("escapes all special chars in one string", () => {
		expect(escapeHtml('<a href="x&y">')).toBe(
			"&lt;a href=&quot;x&amp;y&quot;&gt;",
		);
	});
});
