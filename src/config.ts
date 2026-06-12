export interface Config {
	port: number;
	longbridgeMcpUrl: string;
	longbridgeToken: string;
	logLevel: "debug" | "info" | "warn" | "error";
}

function getEnv(key: string, defaultValue?: string): string {
	return process.env[key] ?? defaultValue ?? "";
}

export function loadConfig(): Config {
	return {
		port: parseInt(getEnv("PORT", "3456"), 10),
		longbridgeMcpUrl: getEnv(
			"LONGBRIDGE_MCP_URL",
			"https://openapi.longbridge.com/mcp",
		),
		longbridgeToken: getEnv("LONGBRIDGE_TOKEN", ""),
		logLevel: getEnv("LOG_LEVEL", "info") as Config["logLevel"],
	};
}
