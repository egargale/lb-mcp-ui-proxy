import { htmlPage } from "./styles.js";
import {
	formatCurrency,
	formatPercent,
	pnlClass,
	arrow,
	escapeHtml,
} from "./utils.js";

interface PortfolioData {
	total_market_value?: number;
	total_cost?: number;
	total_pl?: number;
	total_pl_ratio?: number;
	day_pl?: number;
	day_pl_ratio?: number;
	cash?: number;
	buying_power?: number;
	positions?: PositionData[];
	[key: string]: unknown;
}

interface PositionData {
	symbol?: string;
	name?: string;
	quantity?: number;
	cost_price?: number;
	current_price?: number;
	market_value?: number;
	pl?: number;
	pl_ratio?: number;
	pl_day?: number;
	pl_day_ratio?: number;
	cost?: number;
	currency?: string;
	[key: string]: unknown;
}

export function renderPortfolioDashboard(data: PortfolioData): string {
	const totalValue = data.total_market_value ?? 0;
	const totalPl = data.total_pl ?? 0;
	const totalPlRatio = data.total_pl_ratio ?? 0;
	const dayPl = data.day_pl;
	const dayPlRatio = data.day_pl_ratio;
	const cash = data.cash;
	const buyingPower = data.buying_power;
	const positions = data.positions ?? [];

	const body = `
  <div class="card">
    <div class="flex-between mb-4">
      <h1 style="margin:0">📊 Portfolio</h1>
      <div style="text-align:right">
        <div style="font-size:0.75rem;color:#94a3b8">Last updated</div>
        <div style="font-size:0.8rem">${new Date().toLocaleString()}</div>
      </div>
    </div>

    <div class="grid-${dayPl != null ? "4" : "3"} mb-4">
      <div class="stat" style="background:#172554">
        <div class="stat-label">Total Value</div>
        <div class="stat-value">${formatCurrency(totalValue)}</div>
      </div>
      <div class="stat" style="background:${totalPl >= 0 ? "#052e16" : "#450a0a"}">
        <div class="stat-label">Total P&L</div>
        <div class="stat-value ${pnlClass(totalPl)}">${arrow(totalPl)} ${formatCurrency(Math.abs(totalPl))} (${formatPercent(totalPlRatio)})</div>
      </div>
      ${
				dayPl != null
					? `
      <div class="stat" style="background:${dayPl >= 0 ? "#052e16" : "#450a0a"}">
        <div class="stat-label">Day P&L</div>
        <div class="stat-value ${pnlClass(dayPl)}">${arrow(dayPl)} ${formatCurrency(Math.abs(dayPl))}</div>
      </div>`
					: ""
			}
      ${
				cash != null
					? `
      <div class="stat" style="background:#1a1a2e">
        <div class="stat-label">Cash</div>
        <div class="stat-value">${formatCurrency(cash)}</div>
      </div>`
					: ""
			}
    </div>

    ${
			buyingPower != null
				? `
    <div class="flex-between" style="background:#0f172a;border-radius:8px;padding:12px;margin-bottom:16px">
      <span class="text-sm text-muted">Buying Power</span>
      <span style="font-weight:600">${formatCurrency(buyingPower)}</span>
    </div>`
				: ""
		}

    ${
			positions.length > 0
				? `
    <h2>Positions (${positions.length})</h2>
    <div style="overflow-x:auto">
      <table>
        <thead>
          <tr>
            <th>Symbol</th>
            <th>Qty</th>
            <th>Price</th>
            <th>Value</th>
            <th>P&L</th>
            <th>Return</th>
          </tr>
        </thead>
        <tbody>
          ${positions.map((p) => renderPositionRow(p)).join("")}
        </tbody>
      </table>
    </div>`
				: `
    <div style="text-align:center;padding:32px;color:#94a3b8">
      No positions found
    </div>`
		}
  </div>`;

	return htmlPage("Portfolio", body);
}

function renderPositionRow(pos: PositionData): string {
	const symbol = pos.symbol ?? "N/A";
	const qty = pos.quantity ?? 0;
	const price = pos.current_price ?? pos.cost_price ?? 0;
	const value = pos.market_value ?? qty * (pos.current_price ?? 0);
	const pl = pos.pl ?? 0;
	const plRatio = pos.pl_ratio ?? 0;
	const name = pos.name;

	return `
  <tr>
    <td>
      <strong>${escapeHtml(symbol)}</strong>
      ${name ? `<div class="text-xs text-muted">${escapeHtml(name)}</div>` : ""}
    </td>
    <td>${qty.toLocaleString()}</td>
    <td>${formatCurrency(price)}</td>
    <td>${formatCurrency(value)}</td>
    <td class="${pnlClass(pl)}">${arrow(pl)} ${formatCurrency(Math.abs(pl))}</td>
    <td><span class="badge ${plRatio >= 0 ? "badge-green" : "badge-red"}">${formatPercent(plRatio)}</span></td>
  </tr>`;
}
