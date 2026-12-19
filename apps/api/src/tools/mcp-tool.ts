import type { ToolContract, ToolHandler } from '@metrolens/core';
import type { McpServer } from '@modelcontextprotocol/server';

/**
 * Adds a tool to an MCP server. The SDK derives the JSON Schema from the contract and checks both
 * the arguments and the result against it, so the handler never sees invalid input.
 */
export function registerMcpTool<Input, Output>(
  server: McpServer,
  contract: ToolContract<Input, Output>,
  handler: ToolHandler<Input, Output>,
): void {
  const { name, title, description, input, output } = contract;
  server.registerTool(
    name,
    {
      title,
      description,
      inputSchema: input,
      outputSchema: output,
      // Every MetroLens tool only reads public data.
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const result = await handler.execute(args);
      // The text repeats the result for clients that do not read structured content.
      return {
        structuredContent: result,
        content: [{ type: 'text', text: JSON.stringify(result) }],
      };
    },
  );
}
