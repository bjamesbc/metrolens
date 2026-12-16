import { z } from 'zod';

/**
 * The single definition of a tool. The REST validation, the Claude tool definition, the MCP tool
 * and the TypeScript types are all derived from it, so a rule or a description is written once.
 *
 * Use `z.strictObject` for `input`: a misspelled argument must be an error. Ignoring it would
 * answer a different question from the one that was asked.
 */
export interface ToolContract<Input = unknown, Output = unknown> {
  /** The name a model calls the tool by. Claude allows letters, digits, "_" and "-". */
  readonly name: string;
  /** The name shown to people. */
  readonly title: string;
  /** What a model reads to decide whether to call the tool. Changing it is a prompt change. */
  readonly description: string;
  readonly input: z.ZodType<Input>;
  readonly output: z.ZodType<Output>;
}

/** Answers calls to one tool. It receives input that the contract has already checked. */
export interface ToolHandler<Input, Output> {
  execute(input: Input): Promise<Output>;
}

/** The arguments a handler receives, with defaults filled in. */
export type ToolInput<Contract> = Contract extends ToolContract<infer Input> ? Input : never;

/** The result a handler returns. */
export type ToolOutput<Contract> =
  Contract extends ToolContract<unknown, infer Output> ? Output : never;

export type InputJsonSchema = z.core.JSONSchema.ObjectSchema;

/**
 * The JSON Schema a caller must satisfy. An argument with a default is optional in it.
 *
 * JSON Schema cannot express a rule that involves two arguments, such as "`from` is not after
 * `to`". Zod leaves such a rule out without a warning, so also state it in a description.
 *
 * @throws When the input is not an object, which neither Claude nor MCP accepts.
 */
export function inputJsonSchema(contract: ToolContract): InputJsonSchema {
  const schema = z.toJSONSchema(contract.input, { io: 'input' });
  if (schema.type !== 'object') throw new Error(`The input of ${contract.name} is not an object.`);
  return schema as InputJsonSchema;
}
