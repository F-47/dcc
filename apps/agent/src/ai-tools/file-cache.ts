import { stat } from 'node:fs/promises';

type TCached<T> = { mtimeMs: number; size: number; value: T };

export class FileCache<T> {
  private readonly files = new Map<string, TCached<T>>();

  constructor(private readonly empty: T) {}

  async read(path: string, parse: (path: string) => Promise<T>): Promise<T> {
    const info = await stat(path).catch(() => null);

    if (!info) {
      this.files.delete(path);
      return this.empty;
    }

    const cached = this.files.get(path);

    if (cached?.mtimeMs === info.mtimeMs && cached.size === info.size) {
      return cached.value;
    }

    const value = await parse(path);
    this.files.set(path, { mtimeMs: info.mtimeMs, size: info.size, value });

    return value;
  }

  forgetMissing(present: Set<string>): void {
    for (const path of this.files.keys()) {
      if (!present.has(path)) this.files.delete(path);
    }
  }

  clear(): void {
    this.files.clear();
  }
}
