import { htmlPage } from "./styles.js";
import {
	formatCurrency,
	formatPercent,
	arrow,
	pnlClass,
	escapeHtml,
} from "./utils.js";

/**
 * Quote data shape returned by Longbridge get_quote tool.
 * Fields are in snake_case due to Longbridge's transformation.
 */
interface QuoteData {
	symbol?: string;
	last_done?: number;
	open?: number;
	high?: number;
	low?: number;
	prev_close?: number;
	volume?: number;
	turnover?: number;
	change_rate?: number;
	change_val?: number;
	amplitude?: number;
	[key: string]: unknown;
}

export function renderQuoteCard(quote: QuoteData): string {
	const symbol = quote.symbol ?? "N/A";
	const price = quote.last_done ?? 0;
	const changeRate = quote.change_rate ?? 0;
	const changeVal = quote.change_val ?? 0;
	const open = quote.open;
	const high = quote.high;
	const low = quote.low;
	const prevClose = quote.prev_close;
	const volume = quote.volume;
	const turnover = quote.turnover;
	const amplitude = quote.amplitude;

	const changeSign = changeRate >= 0 ? "up" : "down";
	const changeIcon = arrow(changeRate);

	const body = `
  <div class="card">
    <div class="flex-between mb-4">
      <div>
        <h1 style="margin:0">${escapeHtml(symbol)}</h1>
        <span class="text-sm text-muted">Real-time Quote</span>
      </div>
      <div style="text-align:right">
        <div style="font-size:2rem;font-weight:700">${formatCurrency(price)}</div>
        <div class="${changeSign}" style="font-size:1rem">
          ${changeIcon} ${formatCurrency(Math.abs(changeVal))} (${formatPercent(changeRate)})
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="stat">
        <div class="stat-label">Open</div>
        <div class="stat-value">${formatCurrency(open)}</div>
      </div>
      <div class="stat">
        <div class="stat-label">High</div>
        <div class="stat-value ${pnlClass(high != null && prevClose != null ? high - prevClose : 0)}">${formatCurrency(high)}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Low</div>
        <div class="stat-value ${pnlClass(low != null && prevClose != null ? low - prevClose : 0)}">${formatCurrency(low)}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Prev Close</div>
        <div class="stat-value">${formatCurrency(prevClose)}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Volume</div>
        <div class="stat-value">${volume != null ? formatVolume(volume) : "N/A"}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Turnover</div>
        <div class="stat-value">${turnover != null ? formatCurrency(turnover, 0) : "N/A"}</div>
      </div>
    </div>

    ${
			amplitude != null
				? `
    <div style="margin-top:16px;background:#0f172a;border-radius:8px;padding:12px">
      <div class="flex-between mb-2">
        <span class="text-sm text-muted">Amplitude</span>
        <span class="text-sm" style="font-weight:600">${formatPercent(amplitude)}</span>
      </div>
      <div style="height:6px;background:#334155;border-radius:3px;overflow:hidden">
        <div style="height:100%;width:${Math.min(Math.abs(amplitude) * 10, 100)}%;background:linear-gradient(90deg,#22c55e,#ef4444);border-radius:3px"></div>
      </div>
    </div>`
				: ""
		}
  </div>

  <div class="card" style="text-align:center">
    <p class="text-sm text-muted">Data from Longbridge • ${new Date().toLocaleTimeString()}</p>
  </div>`;

	return htmlPage(`${symbol} Quote`, body);
}

/** Stock search result list */
interface SearchResult {
	symbol?: string;
	name?: string;
	exchange?: string;
	type?: string;
	currency?: string;
	[key: string]: unknown;
}

export function renderSearchResults(
	query: string,
	results: SearchResult[],
): string {
	const rows = results
		.map((r) => {
			const symbol = r.symbol ?? "N/A";
			const name = r.name ?? symbol;
			const exchange = r.exchange ?? "";
			const type = r.type ?? "";
			return `
    <tr>
      <td><strong>${escapeHtml(symbol)}</strong></td>
      <td>${escapeHtml(name)}</td>
      <td><span class="badge badge-blue">${escapeHtml(exchange)}</span></td>
      <td><span class="text-xs text-muted">${escapeHtml(type)}</span></td>
    </tr>`;
		})
		.join("");

	const body = `
  <div class="card">
    <div class="flex-between mb-4">
      <div>
        <h1 style="margin:0">Search: ${escapeHtml(query)}</h1>
        <span class="text-sm text-muted">${results.length} result${results.length !== 1 ? "s" : ""} found</span>
      </div>
    </div>

    ${
			results.length > 0
				? `
    <table>
      <thead>
        <tr>
          <th>Symbol</th>
          <th>Name</th>
          <th>Exchange</th>
          <th>Type</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`
				: `
    <div style="text-align:center;padding:32px;color:#94a3b8">
      No results found for "${escapeHtml(query)}"
    </div>`
		}
  </div>`;

	return htmlPage(`Search: ${query}`, body);
}

function formatVolume(v: number): string {
	if (v >= 1_000_000_000) return (v / 1_000_000_000).toFixed(2) + "B";
	if (v >= 1_000_000) return (v / 1_000_000).toFixed(2) + "M";
	if (v >= 1_000) return (v / 1_000).toFixed(1) + "K";
	return v.toLocaleString();
}
