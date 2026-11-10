export function slugify(value: string, fallback = ''): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return base || fallback;
}

export async function findFreeSlug(base: string, isTaken: (slug: string) => Promise<boolean>): Promise<string> {
  let slug = base;
  let suffix = 2;

  while (await isTaken(slug)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }

  return slug;
}
