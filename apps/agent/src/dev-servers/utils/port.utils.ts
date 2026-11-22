import { createServer } from 'node:net';

type TProbeResult = 'free' | 'taken' | 'unsupported';

const TAKEN_CODES = new Set(['EADDRINUSE', 'EACCES']);
const UNSUPPORTED_ADDRESS_CODES = new Set(['EAFNOSUPPORT', 'EADDRNOTAVAIL']);

function probe(port: number, host: string): Promise<TProbeResult> {
  return new Promise((resolve, reject) => {
    const server = createServer();

    server.once('error', (error: NodeJS.ErrnoException) => {
      if (TAKEN_CODES.has(error.code ?? '')) return resolve('taken');
      if (UNSUPPORTED_ADDRESS_CODES.has(error.code ?? ''))
        return resolve('unsupported');

      reject(error);
    });

    server.once('listening', () => server.close(() => resolve('free')));
    server.listen({ port, host, exclusive: true });
  });
}

export async function isPortInUse(port: number): Promise<boolean> {
  for (const host of ['0.0.0.0', '::', '127.0.0.1', '::1']) {
    if ((await probe(port, host)) === 'taken') return true;
  }

  return false;
}
