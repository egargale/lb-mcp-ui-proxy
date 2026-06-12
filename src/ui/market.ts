import { htmlPage } from "./styles.js";
import { escapeHtml, pnlClass, arrow, formatPercent } from "./utils.js";

interface MarketIndex {
	name?: string;
	code?: string;
	close?: number;
	open?: number;
	high?: number;
	low?: number;
	change?: number;
	change_pct?: number;
	volume?: number;
	[key: string]: unknown;
}

interface MarketStatus {
	market?: string;
	status?: string;
	session?: string;
	[key: string]: unknown;
}

export function renderMarketOverview(data: unknown, market?: string): string {
	// Longbridge may return an array of indices or an object with nested data
	const indices = extractIndices(data);
	const statuses = extractStatuses(data);

	const body = `
  <div class="card">
    <div class="flex-between mb-4">
      <div>
        <h1 style="margin:0">🌍 Market Overview</h1>
        <span class="text-sm text-muted">${
					market ? escapeHtml(market.toUpperCase()) : "All Markets"
				} • ${new Date().toLocaleString()}</span>
      </div>
    </div>

    ${
			statuses.length > 0
				? `
    <div class="grid-${Math.min(statuses.length, 4)} mb-4">
      ${statuses.map(renderStatusCard).join("")}
    </div>`
				: ""
		}

    ${
			indices.length > 0
				? `
    <h2>Indices (${indices.length})</h2>
    <div style="overflow-x:auto">
      <table>
        <thead>
          <tr>
            <th>Index</th>
            <th>Close</th>
            <th>Change</th>
            <th>% Change</th>
            <th>High</th>
            <th>Low</th>
          </tr>
        </thead>
        <tbody>
          ${indices.map(renderIndexRow).join("")}
        </tbody>
      </table>
    </div>`
				: `
    <div style="text-align:center;padding:32px;color:#94a3b8">
      No market data available
    </div>`
		}
  </div>

  <div class="card" style="text-align:center">
    <p class="text-sm text-muted">Data from Longbridge • ${new Date().toLocaleTimeString()}</p>
  </div>`;

	return htmlPage("Market Overview", body);
}

function renderStatusCard(status: MarketStatus): string {
	const name = status.market ?? "Unknown";
	const state = (status.status ?? status.session ?? "").toLowerCase();
	const isOpen = state.includes("open") || state.includes("trading");
	const badgeClass = isOpen ? "badge-green" : "badge-red";
	const label = isOpen ? "Open" : state || "Closed";

	return `
    <div class="stat" style="background:#0f172a">
      <div class="stat-label">${escapeHtml(name.toUpperCase())}</div>
      <div class="stat-value">
        <span class="badge ${badgeClass}">${escapeHtml(label)}</span>
      </div>
    </div>`;
}

function renderIndexRow(idx: MarketIndex): string {
	const name = idx.name ?? idx.code ?? "N/A";
	const close = idx.close;
	const change = idx.change;
	const changePct = idx.change_pct;
	const high = idx.high;
	const low = idx.low;

	return `
    <tr>
      <td><strong>${escapeHtml(name)}</strong></td>
      <td>${close != null ? Number(close).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "N/A"}</td>
      <td class="${pnlClass(change)}">${change != null ? arrow(change) + " " + Math.abs(Number(change)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "N/A"}</td>
      <td><span class="badge ${changePct != null && Number(changePct) >= 0 ? "badge-green" : "badge-red"}">${changePct != null ? formatPercent(changePct) : "N/A"}</span></td>
      <td>${high != null ? Number(high).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "N/A"}</td>
      <td>${low != null ? Number(low).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "N/A"}</td>
    </tr>`;
}

/**
 * Longbridge market data comes in varied shapes depending on the endpoint.
 * These extractors handle the common cases defensively.
 */
function extractIndices(data: unknown): MarketIndex[] {
	if (Array.isArray(data)) return data.filter((item) => isIndexLike(item));
	if (data && typeof data === "object") {
		const obj = data as Record<string, unknown>;
		// May be nested under "indices", "data", "markets", etc.
		for (const key of ["indices", "data", "markets", "items"]) {
			if (Array.isArray(obj[key])) {
				return (obj[key] as unknown[]).filter((item) => isIndexLike(item));
			}
		}
		// Single index object
		if (isIndexLike(obj)) return [obj];
	}
	return [];
}

function extractStatuses(data: unknown): MarketStatus[] {
	if (data && typeof data === "object") {
		const obj = data as Record<string, unknown>;
		for (const key of ["market_status", "statuses", "sessions"]) {
			if (Array.isArray(obj[key])) return obj[key] as MarketStatus[];
		}
		// Single status embedded in the data
		if (obj.market && (obj.status || obj.session)) {
			return [obj as unknown as MarketStatus];
		}
	}
	return [];
}

function isIndexLike(item: unknown): item is MarketIndex {
	if (!item || typeof item !== "object") return false;
	const obj = item as Record<string, unknown>;
	return (
		"name" in obj ||
		"code" in obj ||
		"close" in obj ||
		"change" in obj ||
		"change_pct" in obj
	);
}
