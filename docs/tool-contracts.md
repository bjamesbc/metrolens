# Tool contracts

Every MetroLens tool is defined once, as a contract in `packages/core/src/tools/`: a name, a description, and a Zod schema each for the input and the output. The REST API, the Claude agent and the MCP server derive what they need from it. This page records what a spike proved about that idea, where it has limits, and what is still open.

## What derives from a contract

| Consumer | Code | What it takes from the contract |
|---|---|---|
| REST | `ToolQueryPipe` in `apps/api/src/tools/tool-query.pipe.ts` | Converts the URL's text, checks it, and answers 400 with every problem |
| Claude | `toClaudeTool` in `apps/api/src/tools/claude-tool.ts` | Name, description and JSON Schema |
| MCP | `registerMcpTool` in `apps/api/src/tools/mcp-tool.ts` | The same, plus a check of the input and the result |
| TypeScript | `ToolInput` and `ToolOutput` from `@metrolens/core` | The types of the arguments and the result |

`apps/api/src/tools/one-contract.test.ts` is the proof: REST and a real MCP client accept and refuse the same calls to `get_metric_series`, and Claude and MCP receive the same JSON Schema. No endpoint uses these adapters yet.

## What the spike showed

- **The idea holds.** The adapters contain nothing about a specific tool, so a new tool needs a contract and a handler, not new validation.
- **A URL carries only text.** REST has to turn text into numbers and lists before the check. The conversion reads the contract's JSON Schema, so the contract itself stays strict for Claude and MCP. Booleans are not converted yet, because no planned tool has one.
- **Rules written with `refine` are invisible to the model.** An example is that `from` must not be later than `to`. Zod leaves such a rule out of the JSON Schema without a warning, even when it is about a single argument. It still runs on every call. The description has to state it too.
- **Defaults depend on the side you look from.** An argument with a default is optional for the caller and always present for the handler. The JSON Schema must be generated from the input side (`io: 'input'`), or it tells the model that the argument is required.
- **Claude never sees the output schema.** A Claude tool definition has no place for one, while MCP clients receive it. What a model needs to read a result correctly, such as what an empty list means, belongs in the tool's description.
- **Misspelled arguments must be errors.** `z.strictObject` refuses them. With `z.object` the call would succeed and answer a different question.

## Still open

- **Claude's strict mode.** It makes the model's arguments always match the schema, but supports only part of JSON Schema: no number ranges or text lengths, for example. The contracts use those, so `toClaudeTool` does not turn it on, and the agent has to check each call's arguments itself. The tool selection evals in milestone 2 will show whether it is worth a reduced schema.
- **No live call to Claude.** The definition matches the SDK's types. That a model uses it well is for the same evals to show.
- **Cost of dates.** Zod describes each date with a 200-character pattern, about a quarter of this tool's schema for its two dates. It is sent with every request, so it is worth measuring once the agent records token counts.
- **MCP SDK version.** The spike uses version 2, which accepts Zod schemas directly. It is a development dependency until ADR-004 makes the choice.
- **Metric ids.** The contract accepts any text as a metric id, because the metric catalog does not exist yet. How a model learns the valid ids is decided with the catalog, and so is the answer to an unknown id or to a metric that does not exist for the place.
