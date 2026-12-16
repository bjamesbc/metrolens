---
name: add-tool-contract
description: Add a MetroLens tool contract to packages/core, or change one. Use it when a task needs a new tool for the Claude agent, the REST API or the MCP server, or touches a tool's name, description, input or output.
argument-hint: '<what the tool should answer>'
---

# Add a tool contract

A contract is the only definition of a tool. REST, Claude, MCP and the types derive from it, so the code to change is in `packages/core`, with one exception in step 2. The handler and the endpoint are separate work.

Task: $ARGUMENTS

## 1. Read first

- `docs/tool-contracts.md`: what derives from a contract, and the limits that the rules below come from.
- `packages/core/src/tools/get-metric-series.ts` and its test: the example to follow.
- `docs/roadmap.md`: the tool list, for the planned arguments, and every other mention of the tool or its data, such as "Derived numbers" and the geography rules. If the task differs from it, ask which is right.

Check that no existing tool already answers the question. Two tools with overlapping descriptions make a model pick the wrong one.

## 2. Write the tests

Create `packages/core/src/tools/<tool-name>.test.ts`. Cover:

- which arguments are required, read from `inputJsonSchema(contract)`;
- that every argument has a description;
- each rule you add, including limits and patterns, from both sides: a call it must refuse and the closest one it must accept.

The adapters contain nothing about a specific tool, and `apps/api/src/tools/one-contract.test.ts` proves them with `get_metric_series`, so do not repeat those tests. The exception is an argument of a kind that `ToolQueryPipe` does not convert from URL text yet, such as a boolean: extend the pipe and `tool-query.pipe.test.ts`.

## 3. Write the contract

Create `packages/core/src/tools/<tool-name>.ts`, end it with `satisfies ToolContract<...>` as the example does, and export it from `packages/core/src/index.ts`.

**Schemas**

- Use `z.strictObject`, so a misspelled argument is an error.
- Reuse a field that another contract already defines. If it is private to that file, move it to a shared file in `tools/` instead of copying it.
- Put a limit on every list and count that a caller controls.
- State every rule written with `refine` in a description as well. Zod leaves it out of the JSON Schema without a warning.
- In the output, give every number its unit, its period and its source. Leave out what the source did not publish; never fill it in.

**Descriptions**

Write for a model that knows nothing else about MetroLens.

- Tool: what it returns, when to use it, and when to use another tool instead, but name only tools that exist. If the new tool is now the better choice for something, say so in the other tool's description too.
- Tool: how to read the result, such as what an empty list means. Claude never receives the output schema.
- Argument: the format with a real example, the unit, and what happens when it is left out.
- Say which calculations the tool does, so that the model does not do them itself.

## 4. Check

1. Break each rule you added for a moment and confirm that a test fails. Put it back.
2. Run `pnpm build`, print `inputJsonSchema` of the contract from `packages/core/dist/index.js`, and read it as the model would. Is anything unclear without the code?
3. Update `docs/roadmap.md` if the name or the arguments changed, and `docs/tool-contracts.md` if you learned something that the next contract needs.
4. Changing a name, a description or a schema is a prompt change. Run `pnpm evals` once that command exists; until then, say in the pull request that no eval covers it.

Finish with the `pre-pr-check` skill.
