import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import {
  accountTools,
  handleCreateAccount,
  handleListAccounts,
  handleGetAccount,
  handleDeleteAccount,
  transactionTools,
  handleCreateTransaction,
  handleListTransactions,
  handleGetTransaction,
} from "./tools/index.js";

// Create the MCP server instance
const server = new Server(
  {
    name: "balancebook-mcp",
    version: "0.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Ping tool definition
const pingTool = {
  name: "ping",
  description: "Test connection to the BalanceBook MCP server. Returns a pong response.",
  inputSchema: {
    type: "object",
    properties: {
      message: {
        type: "string",
        description: "Optional message to echo back",
      },
    },
    required: [],
  },
};

// Handler: List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [pingTool, ...accountTools, ...transactionTools],
  };
});

// Handler: Execute tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "ping": {
        const message = (args as { message?: string })?.message;
        const response = message
          ? `🏓 Pong! Your message: "${message}"`
          : "🏓 Pong! BalanceBook MCP server is running.";
        return {
          content: [{ type: "text", text: response }],
        };
      }

      case "create_account": {
        const result = await handleCreateAccount(args as unknown as Parameters<typeof handleCreateAccount>[0]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "list_accounts": {
        const result = await handleListAccounts((args ?? {}) as unknown as Parameters<typeof handleListAccounts>[0]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "get_account": {
        const result = await handleGetAccount(args as unknown as Parameters<typeof handleGetAccount>[0]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "delete_account": {
        const result = await handleDeleteAccount(args as unknown as Parameters<typeof handleDeleteAccount>[0]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "create_transaction": {
        const result = await handleCreateTransaction(args as unknown as Parameters<typeof handleCreateTransaction>[0]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "list_transactions": {
        const result = await handleListTransactions((args ?? {}) as unknown as Parameters<typeof handleListTransactions>[0]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "get_transaction": {
        const result = await handleGetTransaction(args as unknown as Parameters<typeof handleGetTransaction>[0]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      default:
        return {
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
          isError: true,
        };
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: `Error: ${errorMessage}` }],
      isError: true,
    };
  }
});

// Export function to start the server
export async function startServer(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // Log to stderr (stdout is reserved for MCP protocol)
  console.error("BalanceBook MCP server started");
}

export { server };
