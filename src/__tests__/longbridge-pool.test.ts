import { describe, it, expect, vi, beforeEach } from "vitest";
import { LongbridgePool } from "../longbridge-pool.js";
import type { ClientFactory } from "../longbridge-pool.js";

function mockClient(overrides?: {
	callToolResult?: any;
	callToolError?: Error;
}) {
	return {
		connect: vi.fn().mockResolvedValue(undefined),
		callTool: overrides?.callToolError
			? vi.fn().mockRejectedValue(overrides.callToolError)
			: vi.fn().mockResolvedValue(
					overrides?.callToolResult ?? {
						content: [{ type: "text", text: '{"price": 100}' }],
						isError: false,
					},
				),
		getTextContent: vi.fn().mockReturnValue('{"price": 100}'),
		parseJsonResult: vi.fn().mockReturnValue({ price: 100 }),
		close: vi.fn().mockResolvedValue(undefined),
	} as any;
}

describe("LongbridgePool", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	function makePool(opts?: {
		maxConnections?: number;
		idleTimeoutMs?: number;
		clientFactory?: ClientFactory;
	}) {
		return new LongbridgePool({
			mcpUrl: "http://localhost:8080/mcp",
			bearerToken: "test-token",
			maxConnections: opts?.maxConnections ?? 5,
			idleTimeoutMs: opts?.idleTimeoutMs ?? 30_000,
			clientFactory: opts?.clientFactory,
		});
	}

	it("lazy-creates a client on first call", async () => {
		const client = mockClient();
		const factory = vi.fn().mockReturnValue(client);
		const pool = makePool({ clientFactory: factory });

		const result = await pool.call("get_quote", { symbol: "TSLA.US" });

		expect(result).toEqual({ price: 100 });
		expect(factory).toHaveBeenCalledTimes(1);
		expect(client.connect).toHaveBeenCalledTimes(1);
		expect(client.callTool).toHaveBeenCalledWith("get_quote", {
			symbol: "TSLA.US",
		});
	});

	it("reuses idle client on second call", async () => {
		const client = mockClient();
		const factory = vi.fn().mockReturnValue(client);
		const pool = makePool({ clientFactory: factory });

		await pool.call("get_quote", { symbol: "TSLA.US" });
		await pool.call("get_quote", { symbol: "AAPL.US" });

		expect(factory).toHaveBeenCalledTimes(1);
		expect(client.callTool).toHaveBeenCalledTimes(2);
	});

	it("creates multiple clients under concurrency", async () => {
		const client1 = mockClient();
		const client2 = mockClient();
		const factory = vi
			.fn()
			.mockReturnValueOnce(client1)
			.mockReturnValueOnce(client2);
		const pool = makePool({ clientFactory: factory });

		const [r1, r2] = await Promise.all([
			pool.call("get_quote", { symbol: "TSLA.US" }),
			pool.call("get_quote", { symbol: "AAPL.US" }),
		]);

		expect(r1).toEqual({ price: 100 });
		expect(r2).toEqual({ price: 100 });
		expect(factory).toHaveBeenCalledTimes(2);
	});

	it("throws on pool exhaustion", async () => {
		let resolveSlow: () => void;
		const slowPromise = new Promise((resolve) => {
			resolveSlow = () =>
				resolve({
					content: [{ type: "text", text: '{"price": 100}' }],
					isError: false,
				});
		});

		const slowClient = mockClient({ callToolResult: slowPromise });
		const factory = vi.fn().mockReturnValue(slowClient);
		const pool = makePool({ maxConnections: 1, clientFactory: factory });

		// Start one call that won't resolve until we say so
		const slowCall = pool.call("get_quote", { symbol: "TSLA.US" });

		// Give the slow call time to checkout the client
		await new Promise((r) => setTimeout(r, 10));

		// Second call should exhaust the pool
		await expect(pool.call("get_quote", { symbol: "AAPL.US" })).rejects.toThrow(
			"LongbridgePool exhausted",
		);

		// Let the slow call finish so the pool cleans up
		resolveSlow!();
		await slowCall;
	});

	it("auto-reconnects on connection error", async () => {
		const badClient = mockClient({
			callToolError: new Error("ECONNREFUSED"),
		});
		const goodClient = mockClient();
		goodClient.parseJsonResult.mockReturnValue({ price: 200 });

		const factory = vi
			.fn()
			.mockReturnValueOnce(badClient)
			.mockReturnValueOnce(goodClient);
		const pool = makePool({ clientFactory: factory });

		const result = await pool.call("get_quote", { symbol: "TSLA.US" });

		expect(result).toEqual({ price: 200 });
		expect(goodClient.connect).toHaveBeenCalledTimes(1);
	});

	it("does not retry on non-connection errors", async () => {
		const badClient = mockClient({
			callToolError: new Error("Invalid parameter"),
		});
		const factory = vi.fn().mockReturnValue(badClient);
		const pool = makePool({ clientFactory: factory });

		await expect(pool.call("get_quote", { symbol: "BAD" })).rejects.toThrow(
			"Invalid parameter",
		);

		// Should not have created a second client for retry
		expect(factory).toHaveBeenCalledTimes(1);
	});

	it("closes all idle connections on pool.close()", async () => {
		const client = mockClient();
		const factory = vi.fn().mockReturnValue(client);
		const pool = makePool({ clientFactory: factory });

		await pool.call("get_quote", { symbol: "TSLA.US" });
		await pool.close();

		expect(client.close).toHaveBeenCalled();
	});

	it("evicts stale idle clients at checkout", async () => {
		const client1 = mockClient();
		const client2 = mockClient();
		const factory = vi
			.fn()
			.mockReturnValueOnce(client1)
			.mockReturnValueOnce(client2);
		// -1ms timeout = always stale (timestamp diff > -1)
		const pool = makePool({ idleTimeoutMs: -1, clientFactory: factory });

		await pool.call("get_quote", { symbol: "TSLA.US" });
		expect(factory).toHaveBeenCalledTimes(1);

		// The idle client should be evicted as stale, a new one created
		await pool.call("get_quote", { symbol: "AAPL.US" });
		expect(factory).toHaveBeenCalledTimes(2);
		expect(client1.close).toHaveBeenCalled();
	});

	it("propagates MCP-level errors (isError: true)", async () => {
		const client = mockClient({
			callToolResult: {
				content: [{ type: "text", text: "Symbol not found" }],
				isError: true,
			},
		});
		client.getTextContent.mockReturnValue("Symbol not found");
		const factory = vi.fn().mockReturnValue(client);
		const pool = makePool({ clientFactory: factory });

		await expect(pool.call("get_quote", { symbol: "INVALID" })).rejects.toThrow(
			'Longbridge "get_quote" failed: Symbol not found',
		);
	});
});
