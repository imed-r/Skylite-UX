"""Run with: python3 -m unittest discover wall"""
import importlib.machinery
import importlib.util
import os
import tempfile
import unittest
from unittest import mock

path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "skylite-wifi")
loader = importlib.machinery.SourceFileLoader("skylite_wifi", path)
wifi = importlib.util.module_from_spec(importlib.util.spec_from_loader("skylite_wifi", loader))
loader.exec_module(wifi)


class Scan(unittest.TestCase):
    def test_keeps_the_strongest_of_each_name(self):
        found = wifi.parse_scan(
            "bssid / frequency / signal level / flags / ssid\n"
            "a\t2412\t-70\t[WPA2-PSK-CCMP][ESS]\tHome\n"
            "b\t5200\t-50\t[WPA2-PSK-CCMP][ESS]\tHome\n"
            "c\t2412\t-40\t[ESS]\tCaf\\xc3\\xa9 \\\"1\\\"\n"
            "d\t2412\t-60\t[WPA2-EAP-CCMP][ESS]\tWork\n"
            "e\t2412\t-60\t[ESS]\t\n"
            "f\t2412\t-60\t[ESS]\t\\x00\\x00\n")
        self.assertEqual([(n["name"], n["signal"], n["security"]) for n in found], [
            ('Café "1"', -40, "open"), ("Home", -50, "password"), ("Work", -60, "unsupported")])


class Validate(unittest.TestCase):
    def test_refuses_what_could_break_the_file(self):
        for body in ({}, {"name": ""}, {"name": "a\nb"}, {"name": "x" * 33}, {"name": 5},
                     {"name": "a", "password": "short"}, {"name": "a", "password": "12345678\n"},
                     {"name": "a", "password": ["12345678"]}):
            with self.assertRaises(wifi.Problem):
                wifi.validate(body)

    def test_accepts_an_open_network(self):
        self.assertEqual(wifi.validate({"name": "Cafe"}), ("Cafe", "", False))


class Connect(unittest.TestCase):
    def attempt(self, error):
        with tempfile.TemporaryDirectory() as folder:
            config = os.path.join(folder, "wifi.yaml")
            with open(config, "w") as file:
                file.write("old")
            wifi.busy.acquire()
            with mock.patch.multiple(
                    wifi, CONFIG=config, BACKUP=config + ".previous", restart_wifi=mock.Mock(),
                    wait_until_joined=mock.Mock(side_effect=error), link=lambda: "Old",
                    address=lambda: "10.0.0.2"), mock.patch("time.sleep"):
                wifi.connect("New", "password", False)
            with open(config) as file:
                return file.read(), os.listdir(folder)

    def test_keeps_a_network_that_works(self):
        text, files = self.attempt(None)
        self.assertIn('"New": {"password": "password"}', text)
        self.assertEqual((files, wifi.result["state"]), (["wifi.yaml"], "connected"))

    def test_puts_the_old_network_back(self):
        text, files = self.attempt(wifi.Problem("No."))
        self.assertEqual((text, files, wifi.result["state"]), ("old", ["wifi.yaml"], "failed"))
        self.assertEqual(wifi.result["message"], "No. This screen is back on Old.")
        self.assertFalse(wifi.busy.locked())


class Reset(unittest.TestCase):
    def test_needs_a_clear_yes(self):
        with mock.patch.object(wifi, "run") as run:
            for body in ({}, {"confirm": True}, {"forgetWifi": True}):
                with self.assertRaises(wifi.Problem):
                    wifi.start_reset(body)
            run.assert_not_called()

    def test_forgets_wifi_unless_told_to_keep_it(self):
        with mock.patch.object(wifi, "run") as run:
            wifi.start_reset({"confirm": "erase"})
            self.assertIn("--forget-wifi", run.call_args.args)
            wifi.start_reset({"confirm": "erase", "forgetWifi": False})
            self.assertNotIn("--forget-wifi", run.call_args.args)


class Device(unittest.TestCase):
    def test_only_does_what_it_knows(self):
        with mock.patch.object(wifi, "run") as run:
            for body in ({}, {"action": "halt; rm"}, {"action": None}):
                with self.assertRaises(wifi.Problem):
                    wifi.set_power(body)
            for zone in (None, "", "../../etc/passwd", "-h x", "America/New York"):
                with self.assertRaises(wifi.Problem):
                    wifi.set_timezone({"timezone": zone})
            run.assert_not_called()
            wifi.set_power({"action": "shutdown"})
            self.assertEqual(run.call_args.args[-1], "poweroff")
            wifi.set_timezone({"timezone": "America/Argentina/Buenos_Aires"})
            self.assertEqual(run.call_args.args[-1], "America/Argentina/Buenos_Aires")


class Address(unittest.TestCase):
    def test_uses_the_cable_when_wifi_is_off_but_never_docker(self):
        def entry(name, ip):
            return {"ifname": name, "addr_info": [{"local": ip}]}
        with mock.patch.object(wifi, "run") as run:
            run.return_value = wifi.json.dumps([entry("docker0", "172.17.0.1"), entry("eth0", "10.0.0.3")])
            self.assertEqual((wifi.address(), wifi.home_address()), (None, "10.0.0.3"))
            run.return_value = wifi.json.dumps([entry("eth0", "10.0.0.3"), entry("wlan0", "10.0.0.2")])
            self.assertEqual(wifi.home_address(), "10.0.0.2")
            run.return_value = "[]"
            self.assertIsNone(wifi.home_address())


if __name__ == "__main__":
    unittest.main()
