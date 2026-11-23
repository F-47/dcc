const LOCAL_HOSTNAMES = ['localhost', '127.0.0.1', '[::1]'];

export function getLocalHosts(port: number | undefined): Set<string> {
  return new Set(LOCAL_HOSTNAMES.map((hostname) => `${hostname}:${port}`));
}
