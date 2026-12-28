type TArrangement<T> = { order?: T[]; hidden?: T[] };

export function arrangeItems<T extends string>(items: readonly T[], { order = [], hidden = [] }: TArrangement<T> = {}) {
  return [...new Set([...order, ...items])].filter((item) => !hidden.includes(item));
}
