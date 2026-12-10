#!/usr/bin/python3
"""Native messaging host: sets a browser window's name via AppleScript.

Launched by the browser, which is identified from the parent process (Brave
also loads hosts registered for Chrome, so the registration can't tell us).
Reads one message
    {"windowId": <int>, "name": <str>}
and replies {"ok": true, "previous": <name the window had>} or
{"ok": false, "error": "..."}. The name is only written if it differs.
"""
import json
import os
import plistlib
import struct
import subprocess
import sys

SCRIPT = """
on run argv
    set wid to (item 1 of argv) as integer
    set newName to item 2 of argv
    tell application id "%s"
        set w to first window whose id is wid
        set oldName to given name of w
        if oldName is missing value then set oldName to ""
        if oldName is not newName then set given name of w to newName
        return oldName
    end tell
end run
"""


def calling_browser_bundle_id(pid=None):
    """Bundle id of the app that launched us, e.g. com.brave.Browser."""
    pid = os.getppid() if pid is None else pid
    exe = subprocess.run(
        ["/bin/ps", "-o", "comm=", "-p", str(pid)], capture_output=True, text=True
    ).stdout.strip()
    marker = ".app/Contents/MacOS/"
    if marker not in exe:
        raise RuntimeError("can't tell which browser launched the helper: %r" % exe)
    app = exe[: exe.index(marker) + len(".app")]
    with open(os.path.join(app, "Contents", "Info.plist"), "rb") as fh:
        return plistlib.load(fh)["CFBundleIdentifier"]


def read_message():
    header = sys.stdin.buffer.read(4)
    if len(header) < 4:
        return None
    (length,) = struct.unpack("=I", header)
    return json.loads(sys.stdin.buffer.read(length).decode("utf-8"))


def send_message(payload):
    data = json.dumps(payload).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("=I", len(data)) + data)
    sys.stdout.buffer.flush()


def main():
    message = read_message()
    if message is None:
        return
    try:
        bundle_id = calling_browser_bundle_id()
        window_id = int(message["windowId"])
        name = str(message["name"])
        result = subprocess.run(
            ["/usr/bin/osascript", "-e", SCRIPT % bundle_id, str(window_id), name],
            capture_output=True,
            text=True,
            timeout=15,
        )
        if result.returncode == 0:
            send_message({"ok": True, "previous": result.stdout.rstrip("\n")})
        else:
            send_message({"ok": False, "error": result.stderr.strip()})
    except Exception as exc:  # report anything back to the extension console
        send_message({"ok": False, "error": repr(exc)})


if __name__ == "__main__":
    main()
