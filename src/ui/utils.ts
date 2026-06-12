/**
 * Pure utility functions shared across all UI renderers.
 * Formatting, escaping, and display helpers — no CSS or HTML templates.
 */

export function formatCurrency(
	val: number | string | undefined | null,
	decimals = 2,
): string {
	const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
	return (
		"$" +
		n.toLocaleString("en-US", {
			minimumFractionDigits: decimals,
			maximumFractionDigits: decimals,
		})
	);
}

export function formatNumber(val: number | string | undefined | null): string {
	const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
	return n.toLocaleString("en-US");
}

export function formatPercent(
	val: number | string | undefined | null,
	decimals = 2,
): string {
	const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
	return (n >= 0 ? "+" : "") + n.toFixed(decimals) + "%";
}

export function pnlClass(val: number | string | undefined | null): string {
	const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
	return n > 0 ? "up" : n < 0 ? "down" : "neutral";
}

export function arrow(val: number | string | undefined | null): string {
	const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
	return n > 0 ? "▲" : n < 0 ? "▼" : "–";
}

export function truncate(str: string, maxLen: number): string {
	return str.length > maxLen ? str.slice(0, maxLen) + "…" : str;
}

export function escapeHtml(str: string): string {
	return str
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}
