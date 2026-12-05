"""Several units of one appliance, the city list, and the wider Urban Company service catalogue."""
import json
import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from homecue import kb, tools  # noqa: E402

TODAY = date(2026, 12, 2)


class Units(unittest.TestCase):
    def test_two_acs_with_rooms_share_cards_when_due_together(self):
        p = {"items": [{"id": "ac", "last_serviced": "2026-03", "room": "Bedroom"}, {"id": "ac", "last_serviced": "2026-03", "room": "Hall"}]}
        plan = tools.build_care_plan(p, TODAY)
        svc = [i for i in plan["items"] if i["task_id"] == "ac_service"]
        self.assertEqual(len(svc), 1)
        self.assertEqual(svc[0]["item"], "Air conditioner (Bedroom, Hall)")
        self.assertEqual(svc[0]["units"], [0, 1])

    def test_a_unit_with_no_record_makes_the_shared_card_worth_doing(self):
        p = {"items": [{"id": "ac", "last_serviced": "2026-03"}, {"id": "ac", "last_serviced": None}]}
        svc = [i for i in tools.build_care_plan(p, TODAY)["items"] if i["task_id"] == "ac_service"][0]
        self.assertEqual(svc["status"], "no_record")
        self.assertEqual(svc["item"], "Air conditioner ×2")

    def test_profile_keeps_duplicates_and_cleans_rooms(self):
        c = tools.clean_profile({"items": [{"id": "ac", "room": "  Bed   room "}, {"id": "ac"}, {"id": "nonsense"}]})
        self.assertEqual([i["id"] for i in c["items"]], ["ac", "ac"])
        self.assertEqual(c["items"][0]["room"], "Bed room")


class Catalogue(unittest.TestCase):
    def test_cities(self):
        c = kb._load("cities.json")
        names = [x["name"] for x in c["major"] + c["other"]]
        self.assertGreater(len(names), 150)
        self.assertEqual(len(names), len(set(names)))
        for n in ("Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Kolkata", "Chennai", "Pune", "Jaipur", "Surat", "Coimbatore"):
            self.assertIn(n, names)
        for n in ("Dubai", "Singapore", "Riyadh"):
            self.assertNotIn(n, names)

    def test_services_are_urban_company_pages_and_exclude_insta_help(self):
        for sid, s in kb.services().items():
            self.assertTrue(s["url"].startswith("https://www.urbancompany.com/"), sid)
            self.assertNotRegex((sid + s["name"]).lower(), r"insta[ _]?help")
            self.assertNotIn("maid", (sid + s["name"]).lower())

    def test_new_services_are_found(self):
        for q, sid in [("I want a salon at home", "salon_women"), ("massage for men", "massage_men"), ("mixer grinder repair", "mixer_grinder"),
                       ("smart lock for my door", "smart_locks"), ("wall panels", "wall_makeover"), ("handyman", "handyman"), ("pet grooming", "pet_care")]:
            self.assertEqual(tools.find_service(q)["service"]["id"], sid, q)

    def test_native_facts_come_from_the_page(self):
        r = tools.find_service("native water purifier models")
        self.assertGreaterEqual(len(r["facts"]), 7)
        self.assertTrue(all("details" in f for f in r["facts"]))


if __name__ == "__main__":
    unittest.main(verbosity=1)


class NextThreeMonths(unittest.TestCase):
    def test_at_most_three_and_a_mix(self):
        for m in range(1, 13):
            plan = tools.build_care_plan({"items": [{"id": i, "last_serviced": None} for i in ("ac", "geyser", "ro", "air_cooler", "gas_stove", "sofa", "water_tank")]}, date(2027, m, 4))
            soon = plan["soon"]
            self.assertLessEqual(len(soon), 3)
            self.assertLessEqual(sum(1 for i in soon if i["status"] == "season" and i["kind"] == "pro"), 2)

    def test_a_customer_who_just_serviced_their_only_appliance_still_sees_cues(self):
        plan = tools.build_care_plan({"items": [{"id": "ac", "last_serviced": "2026-12"}]}, date(2026, 12, 4))
        services = {(i["service"] or {}).get("id") for i in plan["soon"]}
        self.assertTrue({"painting", "electrician"} & services)   # something that points to another Urban Company service
        self.assertEqual(plan["summary"]["due_now"], 0)

    def test_unknown_dates_are_not_counted_as_due(self):
        plan = tools.build_care_plan({"items": [{"id": i, "last_serviced": None} for i in ("ac", "geyser", "ro", "washing_machine", "refrigerator")]}, date(2026, 12, 4))
        self.assertEqual(plan["summary"]["due_now"], 0)
        self.assertGreater(plan["summary"]["unknown"], 5)

    def test_plumber_check_and_new_items_exist_and_are_translated(self):
        ids = {t["id"] for spec in kb.maintenance()["items"].values() for t in spec["tasks"]} | {t["id"] for k, spec in kb.maintenance()["basics"].items() if not k.startswith("_") for t in spec["tasks"]}
        for tid in ("plumbing_pro", "cooler_service", "stove_service", "sofa_clean"):
            self.assertIn(tid, ids)
        tr = kb._load("i18n.json")["hi"]["tasks"]
        for tid in ids | {"cue_" + c["id"] for c in kb._load("seasons.json")["cues"]}:
            self.assertIn(tid, tr, tid)


class AwarenessFeatures(unittest.TestCase):
    def test_not_tried_yet_hides_used_and_orders_by_home_facts(self):
        prof = {"items": [], "traits": ["pets", "tank"], "used": ["plumbing", "pest_control"]}
        ex = tools.build_care_plan(prof, date(2026, 12, 5))["explore"]
        ids = [e["id"] for e in ex]
        self.assertLessEqual(len(ids), 4)
        self.assertNotIn("plumbing", ids)
        self.assertNotIn("pest_control", ids)
        self.assertIn("water_tank_cleaning", ids)
        self.assertTrue(all(e["service"]["url"].startswith("https://www.urbancompany.com/") for e in ex))

    def test_tank_cleaning_needs_a_tank(self):
        ids = [e["id"] for e in tools.build_care_plan({"items": []}, date(2026, 12, 5))["explore"]]
        self.assertNotIn("water_tank_cleaning", ids)
        self.assertNotIn("termite", ids)   # only for an independent house

    def test_explore_has_no_urgent_wording(self):
        for e in kb._load("explore.json")["services"]:
            for word in ("urgent", "must", "overdue", "limited time", "discount", "offer"):
                self.assertNotIn(word, (e["title"] + " " + e["what"]).lower())

    def test_hindi_explore_cards(self):
        from homecue import lang
        plan = lang.localize_plan(tools.build_care_plan({"items": [], "traits": ["pets"]}, date(2026, 12, 5)), "hi")
        self.assertTrue(any("इ" <= ch <= "ह" for ch in plan["explore"][0]["title"]))
        self.assertIn("आपने बताया", plan["explore"][0]["because"])

    def test_profile_keeps_only_known_traits_and_services(self):
        p = tools.clean_profile({"traits": ["pets", "evil", "pets"], "used": ["plumbing", "nope", "plumbing"]})
        self.assertEqual(p["traits"], ["pets"])
        self.assertEqual(p["used"], ["plumbing"])

    def test_booking_confirmation_reading(self):
        t = date(2026, 12, 5)
        r = tools.parse_booking("Booking confirmed! AC Service and Repair on 3 Dec 2026 at 4 PM. Booking ID 123", t)
        self.assertEqual((r["service"]["id"], r["item_id"], r["month"]), ("ac", "ac", "2026-12"))
        r = tools.parse_booking("Your Bathroom cleaning is scheduled for 20/12/2026", t)
        self.assertEqual((r["used_id"], r["month"], r["future"]), ("bathroom_cleaning", None, True))   # a future date is not a completed service
        r = tools.parse_booking("Plumber visit done on 12th November, 2026", t)
        self.assertEqual((r["service"]["id"], r["month"]), ("plumbing", "2026-11"))
        r = tools.parse_booking("Water purifier service on Nov 3", t)
        self.assertEqual((r["item_id"], r["month"]), ("ro", "2026-11"))
        self.assertFalse(tools.parse_booking("hello there, nothing here", t)["found"])
