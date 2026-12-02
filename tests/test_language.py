"""Hindi, Hinglish and English: detection, instant routing, safety, and the translated cards."""
import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from homecue import agent, lang  # noqa: E402

T = date(2026, 12, 2)


class Detect(unittest.TestCase):
    def test_script_and_words(self):
        self.assertEqual(lang.detect("मेरा एसी ठंडा नहीं कर रहा"), "hi")
        self.assertEqual(lang.detect("mera geyser awaaz kar raha hai"), "hi")
        self.assertEqual(lang.detect("ac kharab hai"), "hi")
        self.assertEqual(lang.detect("Do you have carpenters?"), "en")
        self.assertEqual(lang.detect("my AC is not cooling at all, please help"), "en")
        self.assertEqual(lang.detect("My AC is not cooling"), "en")
        self.assertEqual(lang.detect("My AC is not cooling", "hi"), "hi")   # a choice on the screen wins


class Routing(unittest.TestCase):
    def test_hindi_faults_reach_the_guide_without_the_ai(self):
        for msg, pid in [("नल से पानी टपक रहा है", "tap_leak"), ("mera AC thanda nahi kar raha", "ac_not_cooling"), ("गीजर में आवाज आ रही है", "geyser_noise"),
                         ("मेरा AC चालू नहीं हो रहा", "ac_not_starting"), ("kitchen mein tilchatte hain", "pests_general")]:
            r = agent.lookup(msg, None, T)
            self.assertEqual(r["route"], "diagnose_problem", msg)
            self.assertEqual(r["ui"]["diagnosis"]["problem_id"], pid, msg)

    def test_hindi_emergencies_run_the_safety_check_first(self):
        for msg, pid in [("रसोई में गैस की बदबू आ रही है", "gas_smell"), ("स्विच बोर्ड से चिंगारी निकल रही है", "electrical_danger"),
                         ("switch board se chingari nikal rahi hai", "electrical_danger")]:
            r = agent.lookup(msg, None, T)
            self.assertTrue(r["tools_used"][0]["forced"], msg)
            self.assertEqual(r["ui"]["diagnosis"]["problem_id"], pid, msg)
            self.assertTrue(r["ui"]["diagnosis"]["safety_issue"], msg)

    def test_normal_hindi_is_not_an_emergency(self):
        r = agent.lookup("मेरा गैस चूल्हा जल नहीं रहा", None, T)
        self.assertFalse(r["tools_used"] and r["tools_used"][0]["forced"])


class Cards(unittest.TestCase):
    def test_cards_come_back_in_the_customers_language(self):
        hi = agent.lookup("नल से पानी टपक रहा है", None, T)
        self.assertIn("नल", hi["ui"]["diagnosis"]["problem"])
        self.assertEqual(hi["ui"]["labels"]["causes"], "संभावित कारण")
        roman = agent.lookup("mera nal tapak raha hai", None, T)
        self.assertEqual(roman["lang"], "hi")   # Hindi in Roman letters gets Hindi
        self.assertEqual(roman["ui"]["labels"]["causes"], "संभावित कारण")
        en = agent.lookup("my tap is leaking", None, T)
        self.assertEqual(en["ui"]["diagnosis"]["problem"], "Dripping or leaking tap")

    def test_every_problem_and_task_is_translated(self):
        from homecue import kb
        tr = kb._load("i18n.json")
        for l in ("hi",):
            for p in kb.problems():
                t = tr[l]["problems"][p["id"]]
                self.assertEqual(len(t["causes"]), len(p["causes"]))
                self.assertEqual(len(t["try_first"]), len(p["try_first"]))   # no safety step dropped or added


if __name__ == "__main__":
    unittest.main(verbosity=1)
