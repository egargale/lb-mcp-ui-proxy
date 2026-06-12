import { describe, it, expect } from "vitest";
import { renderOrders, renderOrderForm, renderOrderConfirmation } from "../ui/orders.js";

describe("renderOrders", () => {
	it("renders orders in a table", () => {
		const html = renderOrders([
			{
				order_id: "ord-123",
				symbol: "TSLA.US",
				side: "buy",
				type: "limit",
				price: 200,
				quantity: 10,
				status: "submitted",
				submitted_at: "2025-01-01T10:00:00Z",
			},
		]);
		expect(html).toContain("TSLA.US");
		expect(html).toContain("1 order");
		expect(html).toContain("ord-123");
	});

	it("shows empty state when no orders", () => {
		const html = renderOrders([]);
		expect(html).toContain("No orders found");
	});

	it("marks buy side as green badge", () => {
		const html = renderOrders([
			{ symbol: "X", side: "buy", status: "submitted" },
		]);
		expect(html).toContain("badge-green");
	});

	it("marks sell side as red badge", () => {
		const html = renderOrders([
			{ symbol: "X", side: "sell", status: "submitted" },
		]);
		expect(html).toContain("badge-red");
	});
});

describe("renderOrderForm", () => {
	it("renders form with symbol pre-filled", () => {
		const html = renderOrderForm({ symbol: "TSLA.US" });
		expect(html).toContain('value="TSLA.US"');
		expect(html).toContain("Place Order");
	});

	it("escapes HTML in symbol", () => {
		const html = renderOrderForm({ symbol: '"><script>x</script>' });
		// Should not appear unescaped inside attribute value
		expect(html).toContain('&lt;script&gt;');
	});
});

describe("renderOrderConfirmation", () => {
	it("renders order ID", () => {
		const html = renderOrderConfirmation({ order_id: "ORD-999" });
		expect(html).toContain("ORD-999");
		expect(html).toContain("Order Submitted");
	});

	it("renders raw result JSON", () => {
		const html = renderOrderConfirmation({ status: "filled" });
		expect(html).toContain("filled");
	});
});
