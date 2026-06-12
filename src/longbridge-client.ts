import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import {
	CallToolResultSchema,
	ListToolsResultSchema,
} from "@modelcontextprotocol/sdk/types.js";

/**
 * A lightweight MCP client that connects to the Longbridge MCP server
 * over Streamable HTTP, authenticates via Bearer token, and forwards
 * tool calls.
 */
export class LongbridgeClient {
	private mcpUrl: string;
	private bearerToken: string;
	private client: Client;

	constructor(mcpUrl: string, bearerToken: string) {
		this.mcpUrl = mcpUrl;
		this.bearerToken = bearerToken;
		this.client = new Client(
			{ name: "lb-mcp-ui-proxy", version: "0.1.0" },
			{ capabilities: {} },
		);
	}

	/**
	 * Connect to the Longbridge MCP server using Streamable HTTP.
	 */
	async connect(): Promise<void> {
		const transport = new StreamableHTTPClientTransport(new URL(this.mcpUrl), {
			requestInit: {
				headers: {
					Authorization: `Bearer ${this.bearerToken}`,
					"Content-Type": "application/json",
				},
			},
		});

		await this.client.connect(transport);
	}

	/**
	 * List all available tools from Longbridge.
	 */
	async listTools(): Promise<{
		tools: Array<{ name: string; description?: string; inputSchema?: unknown }>;
	}> {
		const result = await this.client.request(
			{ method: "tools/list", params: {} },
			ListToolsResultSchema,
		);
		return result;
	}

	/**
	 * Call a tool on the Longbridge MCP server.
	 * Returns the raw tool result (JSON text content).
	 */
	async callTool(
		toolName: string,
		args: Record<string, unknown>,
	): Promise<{
		content: Array<{ type: string; text?: string; data?: string }>;
		isError?: boolean;
	}> {
		const result = await this.client.request(
			{
				method: "tools/call",
				params: {
					name: toolName,
					arguments: args,
				},
			},
			CallToolResultSchema,
		);

		return result as {
			content: Array<{ type: string; text?: string; data?: string }>;
			isError?: boolean;
		};
	}

	/**
	 * Get the text content from a Longbridge tool result.
	 * Most Longbridge tools return a single text/plain content item.
	 */
	getTextContent(result: {
		content: Array<{ type: string; text?: string; data?: string }>;
	}): string {
		const textItem = result.content.find((c) => c.type === "text");
		return textItem?.text ?? JSON.stringify(result.content);
	}

	/**
	 * Parse the JSON text response from Longbridge.
	 * Longbridge returns all tool results as serialized JSON text.
	 */
	parseJsonResult(result: {
		content: Array<{ type: string; text?: string; data?: string }>;
	}): unknown {
		const text = this.getTextContent(result);
		try {
			return JSON.parse(text);
		} catch {
			return text;
		}
	}

	/**
	 * Close the client connection.
	 */
	async close(): Promise<void> {
		await this.client.close();
	}

	/**
	 * One-shot backend call. Creates a client, connects, calls the tool,
	 * parses the JSON result, and closes the connection.
	 *
	 * This is the deep interface: callers see one method instead of
	 * connect → callTool → parseJsonResult → close.
	 * Throws on MCP-level errors (isError: true).
	 */
	static async call(
		mcpUrl: string,
		bearerToken: string,
		toolName: string,
		args: Record<string, unknown>,
	): Promise<unknown> {
		const client = new LongbridgeClient(mcpUrl, bearerToken);
		try {
			await client.connect();
			const result = await client.callTool(toolName, args);
			if (result.isError) {
				throw new Error(
					`Longbridge "${toolName}" failed: ${client.getTextContent(result)}`,
				);
			}
			return client.parseJsonResult(result);
		} finally {
			await client.close();
		}
	}
}
