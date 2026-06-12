import { htmlPage } from "./styles.js";
import {
	formatCurrency,
	formatPercent,
	pnlClass,
	arrow,
	escapeHtml,
} from "./utils.js";

interface OptionData {
	symbol?: string;
	strike_price?: number;
	expiry_date?: string;
	option_type?: string;
	last_price?: number;
	implied_volatility?: number;
	delta?: number;
	gamma?: number;
	theta?: number;
	vega?: number;
	volume?: number;
	open_interest?: number;
	[key: string]: unknown;
}

export function renderOptionChain(
	symbol: string,
	options: OptionData[],
): string {
	const calls = options.filter((o) =>
		(o.option_type ?? "").toLowerCase().includes("call"),
	);
	const puts = options.filter((o) =>
		(o.option_type ?? "").toLowerCase().includes("put"),
	);

	const body = `
  <div class="card">
    <div class="flex-between mb-4">
      <div>
        <h1 style="margin:0">📈 ${escapeHtml(symbol)} Options</h1>
        <span class="text-sm text-muted">${options.length} contracts</span>
      </div>
      <div style="display:flex;gap:8px">
        <span class="badge badge-green">${calls.length} Calls</span>
        <span class="badge badge-red">${puts.length} Puts</span>
      </div>
    </div>
  </div>

  <div class="grid-2">
    ${renderOptionTable("Calls", calls, "badge-green", true)}
    ${renderOptionTable("Puts", puts, "badge-red", false)}
  </div>`;

	return htmlPage(`${symbol} Options`, body);
}

function renderOptionTable(
	title: string,
	opts: OptionData[],
	badgeClass: string,
	isCall: boolean,
): string {
	if (opts.length === 0) {
		return `<div class="card"><h2>${title}</h2><p class="text-sm text-muted">No options</p></div>`;
	}

	const rows = opts
		.slice(0, 20)
		.map((o) => {
			const change = o.last_price ?? 0;
			const changeClass = isCall ? "up" : "down";
			return `
    <tr>
      <td>${escapeHtml(o.expiry_date ?? "")}</td>
      <td style="font-weight:600">${formatCurrency(o.strike_price ?? 0)}</td>
      <td class="${changeClass}">${formatCurrency(change)}</td>
      <td>${o.implied_volatility != null ? formatPercent(o.implied_volatility) : "-"}</td>
      <td class="text-xs">${o.delta != null ? o.delta.toFixed(3) : "-"}</td>
      <td class="text-xs">${o.gamma != null ? o.gamma.toFixed(3) : "-"}</td>
    </tr>`;
		})
		.join("");

	return `
  <div class="card">
    <h2><span class="badge ${badgeClass}" style="margin-right:8px">${title}</span> ${opts.length}</h2>
    <div style="overflow-x:auto">
      <table>
        <thead>
          <tr>
            <th>Expiry</th>
            <th>Strike</th>
            <th>Price</th>
            <th>IV</th>
            <th>Δ</th>
            <th>Γ</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;
}

interface AlertData {
	id?: string;
	symbol?: string;
	type?: string;
	condition?: string;
	threshold?: number;
	current_price?: number;
	status?: string;
	triggered_at?: string;
	created_at?: string;
	[key: string]: unknown;
}

export function renderAlerts(alerts: AlertData[]): string {
	const activeCount = alerts.filter(
		(a) => (a.status ?? "").toLowerCase() !== "triggered",
	).length;

	const rows = alerts
		.map((a) => {
			const isActive = (a.status ?? "").toLowerCase() !== "triggered";
			return `
    <tr>
      <td><strong>${escapeHtml(a.symbol ?? "N/A")}</strong></td>
      <td class="text-xs">${escapeHtml(a.condition ?? a.type ?? "")}</td>
      <td>${a.threshold != null ? formatCurrency(a.threshold) : "-"}</td>
      <td>${a.current_price != null ? formatCurrency(a.current_price) : "-"}</td>
      <td>
        <span style="display:inline-block;width:40px;height:22px;background:#334155;border-radius:11px;position:relative;cursor:pointer;${isActive ? "background:#22c55e" : ""}"
          onclick="this.style.background=this.style.background==='#22c55e'?'#334155':'#22c55e'">
          <span style="display:inline-block;width:18px;height:18px;background:white;border-radius:50%;position:absolute;top:2px;${isActive ? "right:2px" : "left:2px"}"></span>
        </span>
      </td>
      <td class="text-xs text-muted">${a.triggered_at ? escapeHtml(a.triggered_at.slice(0, 16)) : "-"}</td>
    </tr>`;
		})
		.join("");

	const body = `
  <div class="card">
    <div class="flex-between mb-4">
      <div>
        <h1 style="margin:0">🔔 Price Alerts</h1>
        <span class="text-sm text-muted">${activeCount} active • ${alerts.length} total</span>
      </div>
    </div>

    ${
			alerts.length > 0
				? `
    <div style="overflow-x:auto">
      <table>
        <thead>
          <tr>
            <th>Symbol</th>
            <th>Condition</th>
            <th>Threshold</th>
            <th>Current</th>
            <th>Active</th>
            <th>Triggered</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="text-xs text-muted mt-4">Toggle switches to enable/disable alerts</p>`
				: `
    <div style="text-align:center;padding:32px;color:#94a3b8">
      No alerts configured
    </div>`
		}
  </div>`;

	return htmlPage("Price Alerts", body);
}
