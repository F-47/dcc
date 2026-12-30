#!/bin/sh
# Installs the newest DevEye: curl -fsSL https://deveye.vercel.app/install.sh | sh
set -eu

fail() {
  echo "$1" >&2
  exit 1
}

as_root() {
  if [ "$(id -u)" -eq 0 ]; then "$@"; else sudo "$@"; fi
}

main() {
  [ "$(uname -s)" = Linux ] || fail "This script is for Linux. On Windows, run: irm https://deveye.vercel.app/install.ps1 | iex"
  [ "$(uname -m)" = x86_64 ] || fail "DevEye needs a 64-bit Intel or AMD processor."

  if command -v apt-get >/dev/null; then
    kind=deb
  elif command -v dnf >/dev/null; then
    kind=rpm
  else
    kind=AppImage
  fi

  folder=$(mktemp -d)
  trap 'rm -rf "$folder"' EXIT
  # apt reads the package as its own user.
  chmod 755 "$folder"

  latest=$(curl -fsSL https://github.com/F-47/deveye/releases/latest/download/latest.json)
  url=$(printf '%s' "$latest" | grep -o "https://[^\"]*\.$kind" | head -n 1)
  [ -n "$url" ] || fail "The newest release has no $kind file."

  echo "Downloading ${url##*/}..."
  curl -fL --progress-bar "$url" -o "$folder/deveye.$kind"

  start="Start it from your app menu, or run: deveye"
  case $kind in
    deb)
      # Refreshing every package list is slow and shows errors of other repositories, so only when it's needed.
      as_root apt-get install -y "$folder/deveye.deb" || {
        as_root apt-get update -qq
        as_root apt-get install -y "$folder/deveye.deb"
      }
      ;;
    rpm) as_root dnf install -y "$folder/deveye.rpm" ;;
    AppImage)
      mkdir -p "$HOME/.local/bin"
      chmod +x "$folder/deveye.AppImage"
      mv "$folder/deveye.AppImage" "$HOME/.local/bin/deveye"
      start="Start it with: ~/.local/bin/deveye"
      ;;
  esac
  echo "DevEye is installed. $start"
}

# Called last, so a download that stops halfway runs nothing.
main
