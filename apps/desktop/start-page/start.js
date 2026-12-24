const message = new URLSearchParams(location.search).get("error");

if (message) {
  document.querySelector("#error p").textContent = message;
  document.querySelector("#error").hidden = false;
  document.querySelector("#loading").hidden = true;
}
