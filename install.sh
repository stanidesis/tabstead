#!/bin/sh
# Registers the window-naming helper with Brave and Chrome (whichever are
# installed). macOS only. Re-run this if you move this folder.
set -eu

HOST_NAME="com.tabstead.host"
EXTENSION_ID="nnokkfdjmiihpmepiimledkljdhkfagd"
HERE="$(cd "$(dirname "$0")" && pwd)"
HOST="$HERE/native-host/host.py"
APP_SUPPORT="$HOME/Library/Application Support"

register() {
  label="$1"; profile_dir="$2"
  if [ ! -d "$profile_dir" ]; then
    echo "skip   $label (not installed)"
    return
  fi
  chmod +x "$HOST"
  mkdir -p "$profile_dir/NativeMessagingHosts"
  cat > "$profile_dir/NativeMessagingHosts/$HOST_NAME.json" <<JSON
{
  "name": "$HOST_NAME",
  "description": "Sets the browser window name for TabStead",
  "path": "$HOST",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$EXTENSION_ID/"]
}
JSON
  echo "ok     $label"
}

register brave  "$APP_SUPPORT/BraveSoftware/Brave-Browser"
register chrome "$APP_SUPPORT/Google/Chrome"

echo
echo "Now load the extension: open brave://extensions (or chrome://extensions),"
echo "enable Developer mode, click 'Load unpacked', and pick:"
echo "  $HERE/extension"
