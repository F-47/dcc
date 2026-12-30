const ENDINGS: Record<string, string> = {
  windows: "-setup.exe",
  deb: ".deb",
  rpm: ".rpm",
  appimage: ".AppImage",
};

type TRelease = { tag_name: string; assets: { name: string; browser_download_url: string }[] };

async function linkLatestFiles() {
  const response = await fetch("https://api.github.com/repos/F-47/deveye/releases/latest");
  if (!response.ok) return;
  const { tag_name: tag, assets }: TRelease = await response.json();

  for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-download]")) {
    const ending = ENDINGS[link.dataset.download ?? ""];
    const file = ending && assets.find(({ name }) => name.endsWith(ending));
    if (file) link.href = file.browser_download_url;
  }
  for (const version of document.querySelectorAll("[data-version]")) version.textContent = `${tag} · `;
}

// Without GitHub's answer, the links still open the release page.
linkLatestFiles().catch(() => {});
