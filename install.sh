#!/bin/bash
# Installs Ducky, or updates it. Run it again at any time. It asks for no password and changes no setting of your Mac.
#   curl -fsSL https://cryptorhinogh.github.io/ducky/install.sh | bash
# Everything is in one function that the last line calls, so half a script does nothing.

install_app() {
  local NAME='Ducky' ID='app.ducky' SITE='https://cryptorhinogh.github.io/ducky' RELEASES='https://github.com/CryptoRhinoGH/ducky/releases/download' LEAF='0e3a54baa6e1ef06f82b4b0addff0edbf0a57f5c' PROTO='=https'
  local SYSTEM='/Applications' OPEN='/usr/bin/open'
  local PATH='/usr/bin:/bin:/usr/sbin:/sbin'; export PATH
  local rule="identifier \"$ID\" and certificate leaf = H\"$LEAF\""
  WORK='' STAGE=''
  umask 022

  say() { printf '%s\n' "$*"; }
  stop() { printf '%s\n' "$*" >&2; exit 1; }
  tidy() { [ -z "$WORK" ] || rm -rf "$WORK"; [ -z "$STAGE" ] || rm -rf "$STAGE"; }
  trap tidy EXIT; trap 'exit 130' INT TERM HUP
  fetch() { curl -fsSL --proto "$PROTO" --proto-redir "$PROTO" --connect-timeout 20 --retry 2 "$@"; }
  fact() { plutil -extract "$1" raw -o - "$WORK/release.json" 2>/dev/null; }
  is_ours() { [ -d "$1" ] && [ ! -L "$1" ] && codesign --verify --deep --strict -R="$rule" "$1" 2>/dev/null; }
  build_of() { plutil -extract CFBundleVersion raw -o - "$1/Contents/Info.plist" 2>/dev/null; }
  whole() { case "$1" in ''|*[!0-9]*) return 1;; esac; [ "${#1}" -le 15 ]; }

  [ "$(id -u)" != 0 ] || stop "Please run this without sudo. $NAME needs no password."
  [ "$(uname -s)" = Darwin ] && [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ] || stop "$NAME needs a Mac with an Apple chip. Nothing was installed."
  WORK=$(mktemp -d "${TMPDIR:-/tmp}/ducky.XXXXXXXX") || stop "There is no room for a temporary file. Nothing was installed."

  say "Looking for the newest $NAME…"
  fetch -o "$WORK/release.json" "$SITE/release.json" || stop "I couldn't reach the download page. Check your connection and try again. Nothing was installed."
  local version build size sum url needs mac
  version=$(fact version); build=$(fact build); size=$(fact size); sum=$(fact sha256); url=$(fact url); needs=$(fact macOS)
  whole "$build" && whole "$size" && whole "${needs%%.*}" && [ "${#sum}" = 64 ] || stop "The download page isn't readable right now. Try again later. Nothing was installed."
  case "$version" in ''|*[!0-9.]*) stop "The download page isn't readable right now. Try again later. Nothing was installed.";; esac
  [ "$url" = "$RELEASES/v$version/$NAME.zip" ] || stop "The download has an address I don't know. Nothing was installed."
  mac=$(sw_vers -productVersion)
  [ "${mac%%.*}" -ge "${needs%%.*}" ] || stop "$NAME needs macOS ${needs%%.*} or newer, and this Mac has $mac. Nothing was installed."

  # Where it is already, else where it can go.
  local folder='' old='' place
  for place in "$SYSTEM" "$HOME/Applications"; do
    if [ -e "$place/$NAME.app" ] || [ -L "$place/$NAME.app" ]; then
      [ "$(plutil -extract CFBundleIdentifier raw -o - "$place/$NAME.app/Contents/Info.plist" 2>/dev/null)" = "$ID" ] || stop "There is another app called $NAME in $place. Nothing was changed."
      folder=$place; old=$place/$NAME.app; break
    fi
  done
  if [ -n "$old" ]; then
    local has; has=$(build_of "$old")
    if whole "$has" && is_ours "$old"; then
      [ "$has" -ne "$build" ] || { say "You already have the newest $NAME, version $version."; return 0; }
      [ "$has" -lt "$build" ] || { say "Your $NAME is newer than the one on the website. Nothing was changed."; return 0; }
    fi
    [ -w "$folder" ] || stop "You can't change apps in $folder with this account. Nothing was changed."
  elif [ -d "$SYSTEM" ] && [ -w "$SYSTEM" ]; then folder=$SYSTEM
  else
    folder=$HOME/Applications
    mkdir -p "$folder" 2>/dev/null && [ -w "$folder" ] || stop "I can't write to your Applications folder. Nothing was installed."
  fi

  say "Downloading $NAME $version…"
  fetch --max-filesize "$size" -o "$WORK/$NAME.zip" "$url" || stop "The download broke off. Please try again. Nothing was changed."
  [ "$(stat -f %z "$WORK/$NAME.zip")" = "$size" ] || stop "The download isn't complete. Please try again. Nothing was changed."
  [ "$(shasum -a 256 "$WORK/$NAME.zip" | cut -d' ' -f1)" = "$sum" ] || stop "The download isn't what it should be. Nothing was changed."

  # Unpacked on the same disk, so that it takes its place in one move.
  STAGE=$(mktemp -d "$folder/.ducky.XXXXXXXX" 2>/dev/null) || stop "I can't write to $folder. Nothing was changed."
  ditto -x -k "$WORK/$NAME.zip" "$STAGE" 2>/dev/null || stop "The download couldn't be unpacked. Is there enough room? Nothing was changed."
  local new=$STAGE/$NAME/$NAME.app
  is_ours "$new" && [ "$(build_of "$new")" = "$build" ] || stop "This isn't $NAME as its maker signed it. Nothing was changed."

  # Quits it as its menu does, and waits. While it works it says no.
  local answer; answer=$(osascript -l JavaScript - "$ID" <<'JS' 2>/dev/null
ObjC.import('AppKit')
function run(words) {
  const all = () => $.NSRunningApplication.runningApplicationsWithBundleIdentifier(words[0])
  const first = all(); if (first.count == 0) return 'closed'
  for (let i = 0; i < first.count; i++) first.objectAtIndex(i).terminate
  for (let i = 0; i < 100; i++) { $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.1)); if (all().count == 0) return 'closed' }
  return 'open'
}
JS
)
  [ "$answer" = closed ] || stop "$NAME is busy with something. Nothing was changed. Run this again when it's done."

  if [ -n "$old" ]; then
    # Both change places in one step. The old one goes only when the new one stands.
    swap "$new" "$old" || { "$OPEN" "$old"; stop "macOS didn't let me replace $NAME, so you still have the old one. Open its menu at the top of the screen and choose Update now."; }
    is_ours "$old" || { swap "$new" "$old"; "$OPEN" "$old"; stop "The new $NAME didn't arrive whole, so you still have the old one."; }
    say "Updated to $NAME $version. Your settings are as they were."
  else
    mv -n "$new" "$folder/$NAME.app" 2>/dev/null && is_ours "$folder/$NAME.app" || stop "$NAME couldn't be put into $folder. Please try again."
    say "$NAME $version is in your Applications folder."
  fi
  "$OPEN" "$folder/$NAME.app" || stop "Open $NAME from your Applications folder."
  say "Look at the top of your screen: there it is."
}

swap() {
  [ "$(osascript -l JavaScript - "$1" "$2" <<'JS' 2>/dev/null
ObjC.bindFunction('renamex_np', ['int', ['char *', 'char *', 'unsigned int']])
function run(two) { return $.renamex_np(two[0], two[1], 2) }
JS
)" = 0 ]
}

install_app </dev/null
