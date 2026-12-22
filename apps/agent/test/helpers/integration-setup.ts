vi.mock('../../src/agent-terminals/pty-host/connection.js', () => ({
  connectPtyHost: () => Promise.reject(new Error('Terminal host is disabled in integration tests')),
}));
