import { BadRequestException, type PipeTransform } from '@nestjs/common';
import { inputJsonSchema, type InputJsonSchema, type ToolContract } from '@metrolens/core';

type JsonSchema = NonNullable<InputJsonSchema['properties']>[string];

/**
 * Turns a URL's query into checked tool input: `@Query(new ToolQueryPipe(contract))`.
 *
 * A URL carries only text, while Claude and MCP clients send real numbers and lists. The text is
 * converted here, so the shared contract can stay strict about types.
 *
 * @throws BadRequestException listing every problem, when the query does not satisfy the contract.
 */
export class ToolQueryPipe<Input> implements PipeTransform<Record<string, unknown>, Input> {
  private readonly properties: Record<string, JsonSchema>;

  constructor(private readonly contract: ToolContract<Input>) {
    this.properties = inputJsonSchema(contract).properties ?? {};
  }

  transform(query: Record<string, unknown>): Input {
    const typed = Object.entries(query).map(([name, value]) => [
      name,
      fromText(value, this.properties[name]),
    ]);
    const result = this.contract.input.safeParse(Object.fromEntries(typed));
    if (result.success) return result.data;
    throw new BadRequestException({
      message: 'The query is not valid.',
      issues: result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
    });
  }
}

/** Leaves text it cannot convert as it is, so that the contract reports the problem. */
function fromText(value: unknown, schema: JsonSchema | undefined): unknown {
  if (typeof schema !== 'object') return value;
  if (schema.type === 'array') {
    // A list with one item looks like a single value: ?metros=38060
    const items: unknown[] = Array.isArray(value) ? value : [value];
    return items.map((item) => fromText(item, schema.items as JsonSchema | undefined));
  }
  const isNumeric = schema.type === 'number' || schema.type === 'integer';
  if (isNumeric && typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  return value;
}
