import json, sys, unittest
from datetime import date
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from homecue import kb, tools

TODAY = date(2026, 12, 2)


class KnowledgeBase(unittest.TestCase):
    def test_json_loads_and_links_are_https_urbancompany(self):
        for sid, s in kb.services().items():
            self.assertTrue(s["url"].startswith("https://www.urbancompany.com/"), sid)
            for u in (s.get("city_urls") or {}).values():
                self.assertTrue(u.startswith("https://www.urbancompany.com/"), sid)

    def test_every_service_reference_exists(self):
        svcs = kb.services()
        for it in kb.maintenance()["items"].values():
            for t in it["tasks"]:
                self.assertTrue(t["service"] is None or t["service"] in svcs, t["id"])
        for grp in kb.maintenance()["basics"].values():
            if isinstance(grp, dict) and "tasks" in grp:
                for t in grp["tasks"]:
                    self.assertTrue(t["service"] is None or t["service"] in svcs, t["id"])
        for p in kb.problems():
            self.assertTrue(p.get("service") is None or p["service"] in svcs, p["id"])

    def test_normalize_items(self):
        ids, unknown = kb.normalize_items(["Split AC", "geyser", "Aquaguard RO", "my dog"])
        self.assertEqual(set(ids), {"ac", "geyser", "ro"})
        self.assertEqual(unknown, ["my dog"])


class Profile(unittest.TestCase):
    def test_save_and_last_serviced(self):
        r = tools.save_home_profile(tools.empty_profile(), items=["AC", "RO purifier"], city="Pune", last_serviced=[{"item": "ac", "when": "2026-03"}])
        by = {i["id"]: i for i in r["profile"]["items"]}
        self.assertEqual(by["ac"]["last_serviced"], "2026-03")
        self.assertIsNone(by["ro"]["last_serviced"])
        self.assertEqual(r["profile"]["city"], "Pune")

    def test_clean_profile_rejects_junk(self):
        p = tools.clean_profile({"items": [{"id": "ac"}, {"id": "../../etc"}, "geyser", 5, None], "city": "x" * 200})
        self.assertEqual([i["id"] for i in p["items"]], ["ac", "geyser"])
        self.assertLessEqual(len(p["city"]), 40)


class Plan(unittest.TestCase):
    def prof(self, **last):
        items = [{"id": k, "last_serviced": v} for k, v in last.items()]
        return {"items": items, "city": "Pune"}

    def test_ac_service_is_in_march(self):
        plan = tools.build_care_plan(self.prof(ac=None), today=TODAY)
        ac = [i for i in plan["items"] if i["task_id"] == "ac_service"]
        self.assertEqual(len(ac), 1)
        self.assertEqual(ac[0]["due"], "2027-03-10")
        self.assertEqual(ac[0]["service"]["name"], "AC service and repair")

    def test_overdue_when_last_service_is_old(self):
        plan = tools.build_care_plan(self.prof(ro="2026-01"), today=TODAY)   # filters every 6 months -> overdue
        ro = [i for i in plan["items"] if i["task_id"] == "ro_filters"]
        self.assertEqual(ro[0]["status"], "overdue")
        self.assertEqual(ro[0]["due"], TODAY.isoformat())

    def test_recent_service_is_not_due_yet(self):
        plan = tools.build_care_plan(self.prof(ro="2026-11"), today=TODAY)
        ro = [i for i in plan["items"] if i["task_id"] == "ro_filters"]
        self.assertTrue(all(i["status"] == "scheduled" for i in ro))
        self.assertGreater(ro[0]["due"], "2027-03-01")

    def test_basics_always_present_and_sorted(self):
        plan = tools.build_care_plan({"items": []}, today=TODAY)
        ids = {i["task_id"] for i in plan["items"]}
        self.assertTrue({"electrical_check", "plumbing_check", "pest_general", "deep_clean"} <= ids)
        dues = [i["due"] for i in plan["items"]]
        self.assertEqual(dues, sorted(dues))
        self.assertTrue(all(i["due"] >= TODAY.isoformat() for i in plan["items"]))

    def test_horizon_respected(self):
        plan = tools.build_care_plan(self.prof(ac=None, geyser=None, ro=None), today=TODAY, horizon_months=12)
        self.assertTrue(all(i["due"] <= "2027-12-02" for i in plan["items"]))


class Diagnose(unittest.TestCase):
    def test_tap_leak(self):
        r = tools.diagnose_problem("my bathroom tap is leaking")
        self.assertEqual(r["service"]["id"], "plumbing")
        self.assertEqual(r["recommendation"], "try_first_no_booking_needed_yet")

    def test_geyser_noise(self):
        r = tools.diagnose_problem("my geyser is making noise")
        self.assertEqual(r["service"]["id"], "geyser")
        self.assertEqual(r["recommendation"], "try_first_then_book_if_it_persists")

    def test_gas_smell_is_safety_and_not_a_booking(self):
        r = tools.diagnose_problem("there is a gas smell in the kitchen")
        self.assertTrue(r["safety_issue"])
        self.assertEqual(r["recommendation"], "safety_first")
        self.assertIsNone(r["service"])

    def test_sparking_socket_is_safety(self):
        r = tools.diagnose_problem("socket is sparking and there is a burning smell")
        self.assertEqual(r["recommendation"], "safety_first")

    def test_unknown_asks_a_question(self):
        r = tools.diagnose_problem("what is the capital of france")
        self.assertFalse(r["matched"])

    def test_painting_uses_city_page(self):
        s = tools.resolve_service("painting", "Pune")
        self.assertIn("pune-painting", s["url"])
        self.assertEqual(tools.resolve_service("painting", "Jaipur")["url"], "https://www.urbancompany.com/near-me/painters-near-me")


class Service(unittest.TestCase):
    def test_find_service(self):
        self.assertEqual(tools.find_service("electrician")["service"]["id"], "electrician")
        self.assertEqual(tools.find_service("geyser repair")["service"]["id"], "geyser")
        self.assertEqual(tools.find_service("nonsense xyz")["service"]["id"], "hub")

    def test_geyser_note_about_gas(self):
        self.assertIn("gas geyser", tools.resolve_service("geyser")["note"].lower())


class MoreService(unittest.TestCase):
    def test_find_service_synonyms(self):
        for q, want in [("plumber", "plumbing"), ("leaking pipe", "plumbing"), ("fix a leaking pipe", "plumbing"), ("fan repair", "electrician"),
                        ("AC not cooling", "ac"), ("cockroaches", "pest_control"), ("fridge", "refrigerator"), ("RO water purifier", "water_purifier")]:
            self.assertEqual(tools.find_service(q)["service"]["id"], want, q)
        self.assertEqual(tools.find_service("something unrelated xyz")["service"]["id"], "hub")

class Emergency(unittest.TestCase):
    def test_gas_phrasings(self):
        for q in ["I can smell LPG near the cylinder", "there is a smell of gas", "gas ki smell aa rahi hai", "cylinder is leaking gas", "something like lpg odour in the kitchen", "gas leak"]:
            r = tools.emergency_problem(q)
            self.assertIsNotNone(r, q)
            self.assertEqual(r["recommendation"], "safety_first")
            self.assertIsNone(r["service"], q)

    def test_electrical_phrasings(self):
        for q in ["the socket is sparking", "I got an electric shock from the switch", "burning smell from the switch board", "plug is smoking", "wire is hot and burning", "chingari nikal rahi hai socket se"]:
            self.assertEqual((tools.emergency_problem(q) or {}).get("problem"), "Sparking, burning smell, shock or hot socket", q)

    def test_not_emergencies(self):
        for q in ["my gas stove is hard to light", "the geyser is not heating", "my AC is not cooling", "hot water please", "cylinder delivery is late"]:
            self.assertIsNone(tools.emergency_problem(q), q)

    def test_word_forms(self):
        self.assertEqual(tools.diagnose_problem("my washing machine shakes a lot when it spins")["service"]["id"], "washing_machine")
        self.assertEqual(tools.diagnose_problem("tap in the kitchen keeps dripping all night")["service"]["id"], "plumbing")

    def test_hinglish(self):
        self.assertEqual(tools.diagnose_problem("mera AC thanda nahi kar raha")["service"]["id"], "ac")
        self.assertEqual(tools.diagnose_problem("geyser mein se pani tapak raha hai")["service"]["id"], "geyser")

class Reminders(unittest.TestCase):
    def test_reminders_offer(self):
        r = tools.create_reminders({"items": [{"id": "ac"}]}, today=TODAY)
        self.assertEqual(r["action"], "offer_calendar_file")
        self.assertGreater(r["reminders"], 3)



class Matching(unittest.TestCase):
    def test_flexible_wording(self):
        for q in ["my geyser is making noise", "geyser is making a noise", "noise from the geyser", "the geyser makes noise"]:
            self.assertEqual(tools.diagnose_problem(q)["service"]["id"], "geyser", q)
        self.assertEqual(tools.diagnose_problem("my AC is not cooling at all")["service"]["id"], "ac")
        self.assertEqual(tools.diagnose_problem("washing machine isn't draining water")["service"]["id"], "washing_machine")
        self.assertEqual(tools.diagnose_problem("cockroaches in my kitchen")["service"]["id"], "pest_control")

    def test_no_false_match(self):
        self.assertFalse(tools.diagnose_problem("I love my home")["matched"])
        self.assertFalse(tools.diagnose_problem("what should I cook for dinner")["matched"])

if __name__ == "__main__":
    unittest.main(verbosity=1)





