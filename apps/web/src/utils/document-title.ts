const BADGE = /^\(\d+\) /;

export function setDocumentTitle(title: string) {
  document.title = (document.title.match(BADGE)?.[0] ?? "") + title;
}

export function setDocumentBadge(count: number) {
  document.title = (count > 0 ? `(${count}) ` : "") + document.title.replace(BADGE, "");
}
