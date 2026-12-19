import type Anthropic from '@anthropic-ai/sdk';
import { inputJsonSchema, type ToolContract } from '@metrolens/core';

/**
 * Describes a tool to Claude. The schema guides the model but does not bind it, so check the
 * arguments of every call against the contract before running the handler.
 */
export function toClaudeTool(contract: ToolContract): Anthropic.Tool {
  return {
    name: contract.name,
    description: contract.description,
    input_schema: inputJsonSchema(contract),
  };
}
