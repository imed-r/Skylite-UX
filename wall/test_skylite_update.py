"""Run with: python3 -m unittest discover wall"""
import hashlib
import importlib.machinery
import importlib.util
import io
import json
import os
import tarfile
import tempfile
import unittest
import urllib.error
from unittest import mock

folder = os.path.dirname(os.path.abspath(__file__))
loader = importlib.machinery.SourceFileLoader("skylite_update", os.path.join(folder, "skylite-update"))
update = importlib.util.module_from_spec(importlib.util.spec_from_loader("skylite_update", loader))
loader.exec_module(update)

IMAGE = "ghcr.io/imed-r/skylite-ux@sha256:" + "a" * 64
COMPOSE = """services:
  skylite-ux:
    image: skylite-ux-fork:2026.12.0-home.13
    restart: unless-stopped
  skylite-ux-db:
    image: postgres:16
"""


def pack(names):
    data = io.BytesIO()
    with tarfile.open(fileobj=data, mode="w:gz") as archive:
        for name in names:
            archive.add(os.path.join(folder, os.path.basename(name)), arcname=name)
    return data.getvalue()


class Release(unittest.TestCase):
    def test_refuses_images_from_elsewhere(self):
        good = {"version": "1.2.3", "image": IMAGE, "helpers": "b" * 64}
        self.assertEqual(update.read_release(json.dumps(good)), good)
        for change in ({"image": "ghcr.io/someone/skylite-ux@sha256:" + "a" * 64}, {"image": IMAGE[:-1]},
                       {"version": "1.2"}, {"helpers": ""}):
            with self.assertRaises(ValueError):
                update.read_release(json.dumps({**good, **change}))

    def test_offers_only_newer_versions(self):
        release = {"version": "1.10.0", "notes": "New"}
        for current, is_offered in ((None, True), ("1.9.0", True), ("1.10.0", False), ("2.0.0", False)):
            with mock.patch.object(update, "read_json", return_value={"version": current}), \
                    mock.patch.object(update, "find_release", return_value=release):
                self.assertEqual(update.check()["available"] is not None, is_offered, current)

    def test_no_release_is_not_an_error(self):
        missing = urllib.error.HTTPError("", 404, "", {}, io.BytesIO())
        with mock.patch.object(update, "download", side_effect=missing):
            self.assertIsNone(update.find_release())
        missing.close()


class Files(unittest.TestCase):
    def test_changes_only_the_image_of_the_app(self):
        changed = update.with_image(COMPOSE, IMAGE)
        self.assertEqual(changed, COMPOSE.replace("skylite-ux-fork:2026.12.0-home.13", IMAGE))
        self.assertEqual(update.with_image(changed, IMAGE), changed)
        with self.assertRaises(ValueError):
            update.with_image("services:\n  other:\n    image: postgres:16\n", IMAGE)

    def test_helpers_must_be_complete_and_untouched(self):
        data = pack(update.HELPERS)
        digest = hashlib.sha256(data).hexdigest()
        self.assertEqual(update.read_helpers(data, digest).keys(), update.HELPERS.keys())
        partial = pack(["skylite-wifi"])
        for bad, name in ((data, "0" * 64), (partial, hashlib.sha256(partial).hexdigest())):
            with self.assertRaises(ValueError):
                update.read_helpers(bad, name)


class RollBack(unittest.TestCase):
    def roll_back(self, phase, has_copy=True):
        with tempfile.TemporaryDirectory() as data:
            journal, compose = os.path.join(data, "updating.json"), os.path.join(data, "docker-compose.yml")
            for path in (journal, compose):
                open(path, "w").close()
            answers = lambda statement: "1" if has_copy else ""
            with mock.patch.multiple(update, JOURNAL=journal, COMPOSE=compose, compose=mock.DEFAULT,
                                     wait_for_app=mock.Mock(return_value=True)), \
                    mock.patch.object(update, "sql", side_effect=answers) as sql:
                self.assertTrue(update.roll_back({"phase": phase, "compose": COMPOSE}))
            with open(compose) as file:
                self.assertEqual(file.read(), COMPOSE)
            self.assertFalse(os.path.exists(journal))
            return [call.args[0] for call in sql.call_args_list if "DATABASE " in call.args[0]]

    def test_puts_the_copy_back(self):
        self.assertEqual(self.roll_back("switching"), [
            "DROP DATABASE IF EXISTS skylite WITH (FORCE)", "ALTER DATABASE skylite_before RENAME TO skylite"])

    def test_keeps_the_database_when_it_was_not_changed_yet(self):
        self.assertEqual(self.roll_back("preparing"), ["DROP DATABASE skylite_before WITH (FORCE)"])

    def test_never_drops_the_database_without_a_copy(self):
        self.assertEqual(self.roll_back("switching", has_copy=False), [])


if __name__ == "__main__":
    unittest.main()
