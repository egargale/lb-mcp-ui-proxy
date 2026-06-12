import { htmlPage } from "./styles.js";
import { formatCurrency, formatNumber, escapeHtml } from "./utils.js";

export function renderDcaPlans(plans: Array<Record<string, unknown>>): string {
	const rows = plans
		.map((p) => {
			const symbol = (p.symbol ?? p.security ?? "N/A") as string;
			const amount = p.amount ?? p.investment_amount ?? 0;
			const frequency = (p.frequency ?? "monthly") as string;
			const status = (p.status ?? "active") as string;
			const nextDate = (p.next_run_date ?? p.next_date ?? "") as string;
			const totalInvested = p.total_invested ?? 0;
			const totalValue = p.total_market_value ?? p.total_value ?? 0;
			const pl =
				typeof totalValue === "number" && typeof totalInvested === "number"
					? totalValue - totalInvested
					: 0;

			return `
    <div style="background:#0f172a;border-radius:8px;padding:16px;margin-bottom:12px">
      <div class="flex-between mb-2">
        <div>
          <strong>${escapeHtml(symbol)}</strong>
          <span class="text-xs text-muted" style="margin-left:8px">${escapeHtml(frequency)}</span>
        </div>
        <span class="badge ${status === "active" ? "badge-green" : "badge-red"}">${escapeHtml(status)}</span>
      </div>
      <div class="grid-3" style="margin-top:8px">
        <div>
          <div class="text-xs text-muted">Amount</div>
          <div style="font-weight:600">${formatCurrency(amount as number)}</div>
        </div>
        <div>
          <div class="text-xs text-muted">Invested</div>
          <div style="font-weight:600">${formatCurrency(totalInvested as number)}</div>
        </div>
        <div>
          <div class="text-xs text-muted">Value</div>
          <div style="font-weight:600;color:${pl >= 0 ? "#22c55e" : "#ef4444"}">${formatCurrency(totalValue as number)}</div>
        </div>
      </div>
      ${
				nextDate
					? `
      <div class="text-xs text-muted mt-2">Next: ${escapeHtml(nextDate)}</div>`
					: ""
			}
    </div>`;
		})
		.join("");

	const body = `
  <div class="card">
    <div class="flex-between mb-4">
      <h1 style="margin:0">🔄 DCA Plans</h1>
      <span class="text-sm text-muted">${plans.length} plan${plans.length !== 1 ? "s" : ""}</span>
    </div>
    ${rows}
  </div>`;

	return htmlPage("DCA Plans", body);
}
