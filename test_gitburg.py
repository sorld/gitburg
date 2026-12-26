import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
import unittest

from gitburg import dataset, history, render, LIMIT


class HistoryTests(unittest.TestCase):
    def test_graph(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)

            def git(*args):
                subprocess.run(["git", "-C", tmp, "-c", "user.name=Tester",
                                "-c", "user.email=test@example.invalid",
                                "-c", "commit.gpgsign=false", *args],
                               capture_output=True, check=True)

            git("init", "-q")
            path = root / "папка с пробелами.py"
            path.write_text("x = 1")
            git("add", ".")
            git("commit", "-qm", "first")
            git("commit", "--allow-empty", "-qm", "empty")
            path.write_text("x = 2")
            (root / "second.js").write_text("x=3")
            git("add", ".")
            git("commit", "-qm", "more")
            records = history(root, 10)
            self.assertEqual(len(records), 3)
            self.assertEqual(records[0][1], [path.name])
            self.assertEqual(records[1][1], [])
            self.assertCountEqual(records[-1][1], [path.name, "second.js"])
            self.assertEqual(history(root, 1), records[-1:])
            self.assertEqual(dataset(records, "r")["files"][0], path.name)

    def test_anon(self):
        sample = dataset([("2026-03-26", ["secret.py", "docs.client"])], "org", True)
        self.assertEqual(sample["name"], "anonymous")
        self.assertEqual(sample["files"], ["file-001.py", "file-002"])

    def test_limit(self):
        sample = dataset([("2026-03-26", list(map(str, range(300))))], "r")
        self.assertEqual(len(sample["files"]), LIMIT)
        self.assertEqual(sample["total"], 300)

    def test_template(self):
        sample = dataset([("2026-03-26", ["</script><img src=x>"])], "<repo>")
        report = render(sample)
        self.assertNotIn("<img src=x>", report)
        self.assertNotIn("<script src=", report)
        self.assertNotIn('href="style.css"', report)
        match = re.search(r'id="dataset">(.*?)</script>', report)
        self.assertEqual(json.loads(match.group(1)), sample)

    def test_no_files(self):
        with self.assertRaises(ValueError):
            dataset([("2026-03-26", [])], "r")
