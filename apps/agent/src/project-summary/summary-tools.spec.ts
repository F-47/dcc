import { SUMMARY_TOOLS } from './summary-tools.js';

const lines = (...events: object[]) =>
  events.map((event) => JSON.stringify(event)).join('\n');

describe('SUMMARY_TOOLS', () => {
  it('adds up every model Claude Code used', () => {
    const model = {
      inputTokens: 2,
      outputTokens: 100,
      cacheReadInputTokens: 4000,
      cacheCreationInputTokens: 300,
    };
    const reply = SUMMARY_TOOLS['claude-code'].read(
      JSON.stringify({
        is_error: false,
        structured_output: { word: 'hi' },
        total_cost_usd: 0.25,
        modelUsage: { sonnet: model, haiku: model },
      }),
    );

    expect(reply).toEqual({
      summary: { word: 'hi' },
      usage: {
        tokens: { input: 4, output: 200, cacheRead: 8000, cacheWrite: 600 },
        costUsd: 0.25,
      },
    });
  });

  it("reads Codex's last message and takes cached tokens out of the input", () => {
    const reply = SUMMARY_TOOLS.codex.read(
      lines(
        { type: 'item.completed', item: { type: 'error', message: 'Note' } },
        {
          type: 'item.completed',
          item: { type: 'agent_message', text: 'I will read the files.' },
        },
        {
          type: 'item.completed',
          item: { type: 'agent_message', text: '{"word":"hi"}' },
        },
        {
          type: 'turn.completed',
          usage: {
            input_tokens: 22306,
            cached_input_tokens: 11092,
            cache_write_input_tokens: 0,
            output_tokens: 106,
          },
        },
      ),
    );

    expect(reply).toEqual({
      summary: { word: 'hi' },
      usage: {
        tokens: { input: 11214, output: 106, cacheRead: 11092, cacheWrite: 0 },
        costUsd: null,
      },
    });
  });

  it('reports why Codex failed', () => {
    const reply = SUMMARY_TOOLS.codex.read(
      lines(
        { type: 'error', message: 'Not supported' },
        { type: 'turn.failed', error: { message: 'Not supported' } },
      ),
    );

    expect(reply).toEqual({ error: 'Not supported' });
  });

  it("fails when Codex's sandbox blocked every command", () => {
    const blocked = {
      type: 'item.completed',
      item: {
        type: 'command_execution',
        aggregated_output: 'CreateProcessAsUserW failed: 5 (Access is denied.)',
        exit_code: null,
      },
    };
    const answer = {
      type: 'item.completed',
      item: { type: 'agent_message', text: '{"word":"hi"}' },
    };

    expect(SUMMARY_TOOLS.codex.read(lines(blocked, answer)).error).toMatch(
      /Windows sandbox/,
    );
    expect(
      SUMMARY_TOOLS.codex.read(
        lines(
          blocked,
          {
            type: 'item.completed',
            item: { type: 'command_execution', exit_code: 0 },
          },
          answer,
        ),
      ).summary,
    ).toEqual({ word: 'hi' });
  });

  it('adds up the steps of an OpenCode run', () => {
    const step = {
      type: 'step_finish',
      part: {
        cost: 0,
        tokens: {
          input: 10,
          output: 5,
          reasoning: 1,
          cache: { read: 100, write: 0 },
        },
      },
    };
    const reply = SUMMARY_TOOLS.opencode.read(
      lines(step, { type: 'text', part: { text: '{"word":"hi"}' } }, step),
    );

    expect(reply).toEqual({
      summary: { word: 'hi' },
      usage: {
        tokens: { input: 20, output: 12, cacheRead: 200, cacheWrite: 0 },
        costUsd: null,
      },
    });
  });
});
