"""Exercise the release gate with the mismatch that shipped in build 34."""
import json
import plistlib
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


CHECK = Path(__file__).resolve().parents[1] / "build/check-release-version.py"
EDITOR = """<small data-ate-release="header">0.8.10 (34)</small>
<span data-ate-release="menu">· ATE 0.8.10 (34)</span>
<p data-ate-release="help">Help version 0.8.10 (34) · Included with the app.</p>"""
IDENTITY = {
    "CFBundleIdentifier": "io.github.willyros01.clearpage",
    "CFBundleShortVersionString": "0.8.10",
    "CFBundleVersion": "34",
    "CFBundleExecutable": "ate-editor",
}


class AppleReleaseVersionTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        self.checker = root / "build" / CHECK.name
        self.checker.parent.mkdir()
        shutil.copyfile(CHECK, self.checker)
        (root / "release.json").write_text(json.dumps({"version": "0.8.10", "build": 34}), encoding="utf-8")
        self.bundle = root / "ATE.app"
        self.plist = self.bundle / "Info.plist"
        self.editor = self.bundle / "public/index.html"
        self.editor.parent.mkdir(parents=True)
        self.plist.write_bytes(plistlib.dumps(IDENTITY, fmt=plistlib.FMT_BINARY))
        self.editor.write_text(EDITOR, encoding="utf-8")

    def result(self, platform="ios"):
        return subprocess.run(
            [sys.executable, str(self.checker), platform, str(self.bundle)],
            capture_output=True, text=True, check=False,
        )

    def test_accepts_matching_native_and_visible_labels(self):
        self.assertEqual(self.result().returncode, 0)

    def test_blocks_the_shipped_build_34_menu_and_help_mismatch(self):
        for prefix, label in (("· ATE ", "Menu"), ("Help version ", "Help")):
            with self.subTest(label=label):
                self.editor.write_text(
                    EDITOR.replace(prefix + "0.8.10 (34)", prefix + "0.8.9 (31)"),
                    encoding="utf-8",
                )
                result = self.result()
                self.assertEqual(result.returncode, 1)
                self.assertIn(f"{label} expected", result.stderr)
                self.assertIn("0.8.9 (31)", result.stderr)

    def test_blocks_wrong_native_build_even_if_labels_match(self):
        self.plist.write_bytes(plistlib.dumps({**IDENTITY, "CFBundleVersion": "31"}))
        result = self.result()
        self.assertEqual(result.returncode, 1)
        self.assertIn("CFBundleVersion expected '34', found '31'", result.stderr)

    @unittest.skipUnless(Path("/bin/sh").is_file(), "Mac command-line contract uses a POSIX fixture")
    def test_mac_reads_editor_from_the_packaged_executable(self):
        binary = self.bundle / "Contents/MacOS/ate-editor"
        binary.parent.mkdir(parents=True)
        (binary.parent.parent / "Info.plist").write_bytes(plistlib.dumps(IDENTITY))
        binary.write_text(
            '#!/bin/sh\n[ "$1" = --print-bundled-editor-html ] || exit 77\n'
            'cat "$(dirname "$0")/editor.html"\n',
            encoding="utf-8",
        )
        binary.chmod(0o755)
        editor = binary.with_name("editor.html")
        editor.write_text(EDITOR, encoding="utf-8")
        self.assertEqual(self.result("mac").returncode, 0)
        editor.write_text(EDITOR.replace("· ATE 0.8.10 (34)", "· ATE 0.8.9 (31)"), encoding="utf-8")
        result = self.result("mac")
        self.assertEqual(result.returncode, 1)
        self.assertIn("Menu expected", result.stderr)
