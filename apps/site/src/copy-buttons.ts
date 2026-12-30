for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  const label = button.querySelector("span")!;

  button.addEventListener("click", async () => {
    await navigator.clipboard.writeText(button.dataset.copy!);
    label.textContent = "Copied";
    setTimeout(() => (label.textContent = "Copy"), 2000);
  });
}
