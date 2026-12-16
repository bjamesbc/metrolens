// The proof behind "every tool is defined once": one contract, reached through REST, MCP and
// Claude, accepts and rejects the same calls. Uses a stand-in handler with made-up values.
import type { Server } from 'node:http';

import { getMetricSeries, type ToolInput, type ToolOutput } from '@metrolens/core';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { McpServer } from '@modelcontextprotocol/server';
import { Controller, Get, type INestApplication, Query } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { toClaudeTool } from './claude-tool.js';
import { registerMcpTool } from './mcp-tool.js';
import { ToolQueryPipe } from './tool-query.pipe.js';

type SeriesInput = ToolInput<typeof getMetricSeries>;
type SeriesOutput = ToolOutput<typeof getMetricSeries>;

const series: SeriesOutput = {
  metric: 'unemployment_rate',
  geography: '38060',
  transform: 'level',
  unit: 'percent',
  frequency: 'monthly',
  source: { name: 'Example source', retrievedOn: '2026-12-01' },
  observations: [{ periodStart: '2026-10-01', periodLabel: 'October 2026', value: 1.5 }],
};
const execute = vi.fn<(input: SeriesInput) => Promise<SeriesOutput>>();

@Controller('series')
class SeriesController {
  @Get()
  get(@Query(new ToolQueryPipe(getMetricSeries)) input: SeriesInput): Promise<SeriesOutput> {
    return execute(input);
  }
}

let app: INestApplication<Server>;
let mcpClient: Client;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ controllers: [SeriesController] }).compile();
  app = moduleRef.createNestApplication();
  await app.init();

  const mcpServer = new McpServer({ name: 'test-server', version: '0.0.0' });
  registerMcpTool(mcpServer, getMetricSeries, { execute });
  mcpClient = new Client({ name: 'test-client', version: '0.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await mcpServer.connect(serverTransport);
  await mcpClient.connect(clientTransport);
});

afterAll(async () => {
  await mcpClient.close();
  await app.close();
});

beforeEach(() => {
  execute.mockReset().mockResolvedValue(series);
});

const callRest = (query: Record<string, string>) =>
  request(app.getHttpServer()).get('/series').query(query);
const callMcp = (args: Record<string, string>) =>
  mcpClient.callTool({ name: getMetricSeries.name, arguments: args });

const validCall = { metric: 'unemployment_rate', geography: '38060' };

describe('a valid call', () => {
  it('reaches the handler with the same input, defaults included, and returns the same result', async () => {
    const rest = await callRest(validCall).expect(200);
    const mcp = await callMcp(validCall);

    const expected = { ...validCall, transform: 'level' };
    expect(execute.mock.calls).toEqual([[expected], [expected]]);
    expect(rest.body).toEqual(series);
    expect(mcp.structuredContent).toEqual(series);
  });
});

describe('an invalid call', () => {
  it.each([
    ['a missing argument', { geography: '38060' }, 'metric'],
    ['a place that is not a CBSA code', { ...validCall, geography: 'Phoenix' }, 'CBSA code'],
    ['a date that does not exist', { ...validCall, from: '2026-02-30' }, 'from'],
    ['a misspelled argument', { ...validCall, form: '2026-01-01' }, 'form'],
    [
      'a range that ends before it starts',
      { ...validCall, from: '2026-02-01', to: '2026-01-01' },
      'must not be later',
    ],
  ])('is refused by REST and MCP with the reason: %s', async (_case, args, reason) => {
    const rest = await callRest(args).expect(400);
    const mcp = await callMcp(args);

    expect(JSON.stringify(rest.body)).toContain(reason);
    expect(mcp.isError).toBe(true);
    expect(JSON.stringify(mcp.content)).toContain(reason);
    expect(execute).not.toHaveBeenCalled();
  });
});

describe('the definition a model reads', () => {
  it('is the same for Claude and for an MCP client', async () => {
    const { tools } = await mcpClient.listTools();
    const claudeTool = toClaudeTool(getMetricSeries);

    expect(tools).toHaveLength(1);
    expect(tools[0]).toMatchObject({
      name: claudeTool.name,
      description: claudeTool.description,
      annotations: { readOnlyHint: true },
    });
    expect(tools[0]?.inputSchema).toEqual(claudeTool.input_schema);
  });
});

it('a result that breaks the contract never reaches an MCP client', async () => {
  execute.mockResolvedValue({ ...series, frequency: 'daily' as 'monthly' });

  const result = await callMcp(validCall);

  expect(result.isError).toBe(true);
  expect(result.structuredContent).toBeUndefined();
});
