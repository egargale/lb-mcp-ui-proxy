import { htmlPage } from "./styles.js";
import {
	formatCurrency,
	formatPercent,
	pnlClass,
	arrow,
	escapeHtml,
} from "./utils.js";

interface OrderData {
	order_id?: string;
	symbol?: string;
	side?: string;
	type?: string;
	price?: number;
	quantity?: number;
	status?: string;
	submitted_at?: string;
	executed_price?: number;
	executed_quantity?: number;
	currency?: string;
	[key: string]: unknown;
}

export function renderOrders(orders: OrderData[]): string {
	const body = `
  <div class="card">
    <div class="flex-between mb-4">
      <h1 style="margin:0">📋 Orders</h1>
      <span class="text-sm text-muted">${orders.length} order${orders.length !== 1 ? "s" : ""}</span>
    </div>

    ${
			orders.length > 0
				? `
    <div style="overflow-x:auto">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Symbol</th>
            <th>Side</th>
            <th>Type</th>
            <th>Price</th>
            <th>Qty</th>
            <th>Status</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          ${orders.map((o) => renderOrderRow(o)).join("")}
        </tbody>
      </table>
    </div>`
				: `
    <div style="text-align:center;padding:32px;color:#94a3b8">
      No orders found
    </div>`
		}
  </div>`;

	return htmlPage("Orders", body);
}

function renderOrderRow(o: OrderData): string {
	const side = o.side ?? "";
	const sideLower = side.toLowerCase();
	const sideBadge =
		sideLower === "buy"
			? "badge-green"
			: sideLower === "sell"
				? "badge-red"
				: "badge-blue";
	const status = o.status ?? "";
	const statusLower = status.toLowerCase();
	const statusBadge = ["filled", "executed"].includes(statusLower)
		? "badge-green"
		: ["pending", "submitted"].includes(statusLower)
			? "badge-blue"
			: ["cancelled", "rejected"].includes(statusLower)
				? "badge-red"
				: "badge-blue";

	return `
  <tr>
    <td class="text-xs text-muted">${escapeHtml(truncateId(o.order_id ?? ""))}</td>
    <td><strong>${escapeHtml(o.symbol ?? "N/A")}</strong></td>
    <td><span class="badge ${sideBadge}">${escapeHtml(side)}</span></td>
    <td class="text-xs">${escapeHtml(o.type ?? "")}</td>
    <td>${o.price ? formatCurrency(o.price) : "Market"}</td>
    <td>${(o.quantity ?? 0).toLocaleString()}</td>
    <td><span class="badge ${statusBadge}">${escapeHtml(status)}</span></td>
    <td class="text-xs text-muted">${o.submitted_at ? escapeHtml(o.submitted_at.slice(0, 16)) : ""}</td>
  </tr>`;
}

interface OrderFormData {
	symbol?: string;
	side?: string;
	order_type?: string;
	price?: number;
	quantity?: number;
	[key: string]: unknown;
}

export function renderOrderForm(defaults: OrderFormData): string {
	const body = `
  <div class="card" style="max-width:480px;margin:0 auto">
    <h1 style="margin:0 0 4px">📝 Place Order</h1>
    <p class="text-sm text-muted mb-4">Longbridge • ${escapeHtml(defaults.symbol ?? "") || "New Order"}</p>

    <form onsubmit="return false">
      <div class="mb-4">
        <label class="text-sm text-muted" style="display:block;margin-bottom:4px">Symbol</label>
        <input id="symbol" value="${escapeHtml(defaults.symbol ?? "")}" placeholder="e.g. TSLA.US"
          style="width:100%;padding:10px 12px;background:#0f172a;border:1px solid #334155;border-radius:8px;color:#e2e8f0;font-size:1rem">
      </div>

      <div class="grid-2 mb-4">
        <div>
          <label class="text-sm text-muted" style="display:block;margin-bottom:4px">Side</label>
          <select id="side"
            style="width:100%;padding:10px 12px;background:#0f172a;border:1px solid #334155;border-radius:8px;color:#e2e8f0;font-size:1rem">
            <option value="buy" ${(defaults.side ?? "buy") === "buy" ? "selected" : ""}>Buy</option>
            <option value="sell" ${defaults.side === "sell" ? "selected" : ""}>Sell</option>
          </select>
        </div>
        <div>
          <label class="text-sm text-muted" style="display:block;margin-bottom:4px">Order Type</label>
          <select id="orderType"
            style="width:100%;padding:10px 12px;background:#0f172a;border:1px solid #334155;border-radius:8px;color:#e2e8f0;font-size:1rem">
            <option value="market" ${(defaults.order_type ?? "market") === "market" ? "selected" : ""}>Market</option>
            <option value="limit" ${defaults.order_type === "limit" ? "selected" : ""}>Limit</option>
          </select>
        </div>
      </div>

      <div id="priceField" class="mb-4" style="display:${defaults.order_type === "limit" ? "block" : "none"}">
        <label class="text-sm text-muted" style="display:block;margin-bottom:4px">Limit Price</label>
        <input id="price" value="${defaults.price ?? ""}" placeholder="0.00" type="number" step="0.01"
          style="width:100%;padding:10px 12px;background:#0f172a;border:1px solid #334155;border-radius:8px;color:#e2e8f0;font-size:1rem">
      </div>

      <div class="mb-4">
        <label class="text-sm text-muted" style="display:block;margin-bottom:4px">Quantity</label>
        <input id="quantity" value="${defaults.quantity ?? ""}" placeholder="Number of shares" type="number"
          style="width:100%;padding:10px 12px;background:#0f172a;border:1px solid #334155;border-radius:8px;color:#e2e8f0;font-size:1rem">
      </div>

      <button onclick="confirmOrder()" class="btn btn-success" style="width:100%;justify-content:center;font-size:1rem;padding:12px">
        ⚡ Confirm Order
      </button>
    </form>

    <div id="result" style="margin-top:12px;display:none"></div>

    <script>
      document.getElementById('orderType').addEventListener('change', function() {
        document.getElementById('priceField').style.display = this.value === 'limit' ? 'block' : 'none';
      });

      function confirmOrder() {
        const order = {
          symbol: document.getElementById('symbol').value,
          side: document.getElementById('side').value,
          type: document.getElementById('orderType').value,
          price: document.getElementById('orderType').value === 'limit' ? parseFloat(document.getElementById('price').value) : undefined,
          quantity: parseInt(document.getElementById('quantity').value)
        };

        if (!order.symbol || !order.quantity) {
          document.getElementById('result').innerHTML = '<div style="color:#ef4444">Please fill in symbol and quantity</div>';
          document.getElementById('result').style.display = 'block';
          return;
        }

        // Send order via postMessage to parent (Goose/MCP host)
        window.parent.postMessage({
          type: 'tool',
          payload: {
            toolName: 'lb_place_order',
            params: order
          }
        }, '*');

        document.getElementById('result').innerHTML = '<div style="color:#22c55e">Order submitted...</div>';
        document.getElementById('result').style.display = 'block';
      }
    </script>
  </div>`;

	return htmlPage("Place Order", body);
}

export function renderOrderConfirmation(
	result: Record<string, unknown>,
): string {
	const orderId = result.order_id ?? result.orderId ?? "N/A";
	const body = `
  <div class="card" style="max-width:480px;margin:0 auto;text-align:center">
    <div style="font-size:3rem;margin-bottom:12px">✅</div>
    <h1 style="margin:0 0 4px">Order Submitted</h1>
    <p class="text-sm text-muted mb-4">Order ID: ${escapeHtml(String(orderId))}</p>
    <pre style="background:#0f172a;padding:16px;border-radius:8px;text-align:left;font-size:0.8rem;overflow-x:auto">${escapeHtml(JSON.stringify(result, null, 2))}</pre>
  </div>`;

	return htmlPage("Order Submitted", body);
}

function truncateId(id: string): string {
	return id.length > 12 ? id.slice(0, 12) + "…" : id;
}
