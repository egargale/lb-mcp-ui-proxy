import { LongbridgeClient } from "./longbridge-client.js";

interface PooledClient {
	client: LongbridgeClient;
	lastUsed: number;
}

/**
 * Factory for creating LongbridgeClient instances.
 * Default implementation creates real clients; tests can inject a mock.
 */
export type ClientFactory = (
	mcpUrl: string,
	bearerToken: string,
) => LongbridgeClient;

/**
 * A pool of LongbridgeClient instances that provides lazy initialization,
 * connection reuse, auto-reconnect, and idle eviction.
 *
 * Interface: two methods — call() and close(). Everything else is
 * implementation detail hidden behind the seam.
 */
export class LongbridgePool {
	private mcpUrl: string;
	private bearerToken: string;
	private createClient: ClientFactory;
	private idle: PooledClient[] = [];
	private activeCount = 0;
	private maxConnections: number;
	private idleTimeoutMs: number;

	constructor(opts: {
		mcpUrl: string;
		bearerToken: string;
		maxConnections?: number;
		idleTimeoutMs?: number;
		clientFactory?: ClientFactory;
	}) {
		this.mcpUrl = opts.mcpUrl;
		this.bearerToken = opts.bearerToken;
		this.maxConnections = opts.maxConnections ?? 10;
		this.idleTimeoutMs = opts.idleTimeoutMs ?? 30_000;
		this.createClient =
			opts.clientFactory ?? ((url, token) => new LongbridgeClient(url, token));
	}

	/**
	 * Call a backend tool. Handles lazy connection, reuse, and auto-reconnect.
	 */
	async call(
		toolName: string,
		args: Record<string, unknown>,
	): Promise<unknown> {
		const client = await this.checkout();
		try {
			const result = await client.callTool(toolName, args);
			if (result.isError) {
				throw new Error(
					`Longbridge "${toolName}" failed: ${client.getTextContent(result)}`,
				);
			}
			const parsed = client.parseJsonResult(result);
			this.checkin(client);
			return parsed;
		} catch (err) {
			// Connection error — discard and retry once with a fresh client
			this.activeCount--;
			if (this.isConnectionError(err)) {
				return this.retryOnce(toolName, args);
			}
			throw err;
		}
	}

	/**
	 * Close all idle connections. Active connections close when returned.
	 */
	async close(): Promise<void> {
		const closing = this.idle.map((p) => p.client.close());
		this.idle = [];
		await Promise.all(closing);
	}

	// ── Internals ──────────────────────────────────────────────

	private async checkout(): Promise<LongbridgeClient> {
		// Evict stale idle clients
		while (this.idle.length > 0) {
			const pooled = this.idle.shift()!;
			if (Date.now() - pooled.lastUsed > this.idleTimeoutMs) {
				// Stale — close silently, try next
				pooled.client.close().catch(() => {});
				continue;
			}
			return pooled.client;
		}

		// No idle clients — create one if under the cap
		if (this.activeCount >= this.maxConnections) {
			throw new Error(
				`LongbridgePool exhausted: ${this.activeCount} active connections (max ${this.maxConnections})`,
			);
		}

		const client = this.createClient(this.mcpUrl, this.bearerToken);
		await client.connect();
		this.activeCount++;
		return client;
	}

	private checkin(client: LongbridgeClient): void {
		this.idle.push({ client, lastUsed: Date.now() });
		this.activeCount--;
	}

	private async retryOnce(
		toolName: string,
		args: Record<string, unknown>,
	): Promise<unknown> {
		const client = await this.checkout();
		try {
			const result = await client.callTool(toolName, args);
			if (result.isError) {
				throw new Error(
					`Longbridge "${toolName}" failed: ${client.getTextContent(result)}`,
				);
			}
			const parsed = client.parseJsonResult(result);
			this.checkin(client);
			return parsed;
		} catch (err) {
			this.activeCount--;
			throw err;
		}
	}

	private isConnectionError(err: unknown): boolean {
		if (err instanceof Error) {
			const msg = err.message.toLowerCase();
			return (
				msg.includes("econnrefused") ||
				msg.includes("econnreset") ||
				msg.includes("etimedout") ||
				msg.includes("socket") ||
				msg.includes("closed") ||
				msg.includes("not connected") ||
				msg.includes("disconnected")
			);
		}
		return false;
	}
}
