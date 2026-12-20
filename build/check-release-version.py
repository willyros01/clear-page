"""Fail a release if its native identity and packaged editor labels disagree."""

import argparse
import json
import plistlib
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path


class ReleaseLabels(HTMLParser):
    prefixes = {"header": "", "menu": "· ATE ", "help": "Help version "}
    suffixes = {"help": " · Included with the app."}

    def __init__(self):
        super().__init__()
        self.labels = {}
        self.active = None

    def handle_starttag(self, tag, attrs):
        if self.active is not None:
            raise ValueError("release labels must contain plain text")
        location = dict(attrs).get("data-ate-release")
        if location is not None:
            if location not in self.prefixes or location in self.labels:
                raise ValueError(f"invalid or duplicate release label: {location}")
            self.active = (tag, location, [])

    def handle_data(self, data):
        if self.active is not None:
            self.active[2].append(data)

    def handle_endtag(self, tag):
        if self.active is not None:
            element, location, content = self.active
            if tag != element:
                raise ValueError(f"unclosed release label: {location}")
            self.labels[location] = "".join(content).strip()
            self.active = None

    def verify(self, editor_html, version, build):
        self.feed(editor_html)
        self.close()
        if self.active is not None:
            raise ValueError(f"unclosed release label: {self.active[1]}")
        for name, prefix in self.prefixes.items():
            expected = f"{prefix}{version} ({build}){self.suffixes.get(name, '')}"
            found = self.labels.get(name)
            if found != expected:
                raise ValueError(f"{name.capitalize()} expected {expected!r}, found {found!r}")


def verify(platform, bundle, release):
    version, build = release["version"], str(release["build"])
    if platform == "html":
        editor_html = bundle.read_text(encoding="utf-8")
    else:
        plist = bundle / ("Info.plist" if platform == "ios" else "Contents/Info.plist")
        info = plistlib.loads(plist.read_bytes())
        for key, expected in (
            ("CFBundleIdentifier", "io.github.willyros01.clearpage"),
            ("CFBundleShortVersionString", version),
            ("CFBundleVersion", build),
        ):
            found = info.get(key)
            if found != expected:
                raise ValueError(f"{key} expected {expected!r}, found {found!r}")
        if platform == "ios":
            editor_html = (bundle / "public/index.html").read_text(encoding="utf-8")
        else:
            name = info.get("CFBundleExecutable")
            if not isinstance(name, str) or not name or Path(name).name != name or name in {".", ".."}:
                raise ValueError("invalid Mac app executable name")
            executable = (bundle / "Contents/MacOS" / name).resolve()
            if executable.parent != (bundle / "Contents/MacOS").resolve():
                raise ValueError("the Mac executable is outside the app bundle")
            # This reads the real Tauri asset without starting a window or a simulator.
            result = subprocess.run(
                [str(executable), "--print-bundled-editor-html"],
                stdout=subprocess.PIPE,
                check=True,
                timeout=15,
            )
            editor_html = result.stdout.decode("utf-8")
    ReleaseLabels().verify(editor_html, version, build)
    print(f"PASS: {platform} version {version} ({build}); header, Menu and Help match.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("platform", choices=["ios", "mac", "html"])
    parser.add_argument("bundle", type=Path)
    args = parser.parse_args()
    try:
        release = json.loads((Path(__file__).resolve().parent.parent / "release.json").read_text(encoding="utf-8"))
        verify(args.platform, args.bundle, release)
    except (OSError, ValueError, KeyError, TypeError, plistlib.InvalidFileException, subprocess.SubprocessError) as error:
        print(f"Release blocked: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
