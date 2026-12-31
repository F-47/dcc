const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

async function showStarCount() {
  const response = await fetch("https://api.github.com/repos/F-47/deveye");
  if (!response.ok) return;
  const { stargazers_count: stars }: { stargazers_count: number } = await response.json();

  for (const link of document.querySelectorAll<HTMLElement>("[data-stars]")) {
    link.querySelector("[data-star-count]")!.textContent = compact.format(stars);
    link.querySelector<HTMLElement>("[data-star-badge]")!.hidden = false;
    link.ariaLabel = `DevEye on GitHub, ${stars} ${stars === 1 ? "star" : "stars"}`;
  }
}

// Without GitHub's answer, the link still shows its icon.
showStarCount().catch(() => {});
