import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PtySessions } from '../src/agent-terminals/pty-host/sessions.js';

describe('Pseudo-terminal sessions (integration)', () => {
  it('runs a real process, accepts input, and retains output for reattachment', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'deveye-pty-test-'));
    const sessionId = randomUUID();
    let output = '';
    let exitCode: number | undefined;
    let started = false;
    const sessions = new PtySessions({
      output: (_id, data) => {
        output += data;
      },
      exit: (_id, code) => {
        exitCode = code;
      },
      changed: () => {},
    });

    try {
      sessions.start({
        session: {
          id: sessionId,
          projectId: null,
          projectName: null,
          tool: 'cmd',
          cwd: directory,
          startedAt: new Date().toISOString(),
          exitCode: null,
          isRunning: true,
          isBusy: false,
        },
        command: process.execPath,
        args: ['-i'],
        env: {},
        cwd: directory,
        cols: 100,
        rows: 30,
      });
      started = true;
      sessions.write(sessionId, "console.log(['PTY','-RESULT'].join(''))\r");
      await vi.waitFor(() => expect(output).toContain('PTY-RESULT'), {
        timeout: 10000,
      });
      expect(sessions.attach(sessionId).output).toContain('PTY-RESULT');
      sessions.resize(sessionId, 120, 40);
      sessions.write(sessionId, 'process.exit(0)\r');
      await vi.waitFor(() => expect(exitCode).toBe(0), { timeout: 10000 });
      expect(sessions.attach(sessionId).session.isRunning).toBe(false);
      sessions.remove(sessionId);
      expect(sessions.list()).toEqual([]);
    } finally {
      sessions.remove(sessionId);
      if (started && exitCode === undefined) {
        await vi.waitFor(() => expect(exitCode).toBeDefined(), {
          timeout: 10000,
        });
      }
      await rm(directory, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 100,
      });
    }
  }, 25000);
});
