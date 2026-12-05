"""Tests for the fast path: the no-AI half of a chat turn (which tool runs, and that it runs in code)."""
import sys
import time
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from homecue import agent  # noqa: E402

TODAY = date(2026, 12, 2)
HOME = {"items": [{"id": "ac", "last_serviced": None}, {"id": "ro", "last_serviced": None}], "city": "Pune"}


def route(message, profile=None):
    return agent.lookup(message, profile, TODAY)["route"]


class FastPath(unittest.TestCase):
    def test_problems_go_to_the_problem_helper(self):
        self.assertEqual(route("My AC is not cooling"), "diagnose_problem")
        self.assertEqual(route("My tap is leaking, who can fix it?"), "diagnose_problem")

    def test_emergencies_run_the_safety_check_first(self):
        r = agent.lookup("There is a gas smell in my kitchen", None, TODAY)
        self.assertEqual(r["route"], "diagnose_problem")
        self.assertTrue(r["tools_used"][0]["forced"])
        self.assertTrue(r["ui"]["diagnosis"]["safety_issue"])

    def test_plan_and_reminder_questions_need_a_saved_home(self):
        self.assertEqual(route("What should I maintain this month?", HOME), "build_care_plan")
        self.assertEqual(route("Remind me when things are due", HOME), "create_reminders")
        self.assertIsNone(route("What should I maintain this month?"))   # nothing saved: the AI asks to set up

    def test_service_questions_go_to_the_service_matcher(self):
        self.assertEqual(route("Do you have carpenters?"), "find_service")
        self.assertEqual(route("Which service fixes a TV?"), "find_service")

    def test_the_ai_decides_when_it_is_not_obvious(self):
        self.assertIsNone(route("Hello"))
        self.assertEqual(route("I have an AC and a geyser in my flat in Pune"), "save_home_profile")   # a plain list is saved in code
        self.assertIsNone(route("AC serviced in March 2026 and I also have a geyser"))   # dates: the AI reads the sentence
        self.assertEqual(route("मेरे घर में एसी और गीजर है"), "save_home_profile")
        self.assertIsNone(route("My AC was last serviced in March 2026", HOME))

    def test_it_is_instant(self):
        t = time.time()
        for _ in range(20):
            agent.lookup("My AC is not cooling", None, TODAY)
        self.assertLess((time.time() - t) / 20, 0.5)   # code only: a network call to the AI would take over a second


if __name__ == "__main__":
    unittest.main(verbosity=1)


class HowOftenQuestions(unittest.TestCase):
    HOME = {"items": [{"id": "ro", "last_serviced": "2026-01"}, {"id": "ac", "last_serviced": None}], "city": "Pune"}

    def test_how_often_goes_to_the_plan_not_a_fault_card(self):
        from datetime import date
        for q in ("How often should I clean my RO filters?", "how often should I service my AC", "kitni baar geyser saaf karna chahiye",
                  "मेरे एसी की सर्विस कितनी बार करानी चाहिए"):
            r = agent.lookup(q, self.HOME, date(2026, 12, 5))
            self.assertEqual(r["route"], "build_care_plan", q)

    def test_a_fault_with_how_often_is_still_a_fault(self):
        from datetime import date
        r = agent.lookup("my tap drips, how often should I clean it", self.HOME, date(2026, 12, 5))
        self.assertEqual(r["route"], "diagnose_problem")


class ModelOutputCleanup(unittest.TestCase):
    def test_leaked_thought_marker_and_control_tokens_are_removed(self):
        from homecue import guards
        self.assertEqual(guards.clean_text("thoughtThere are several Native models."), "There are several Native models.")
        self.assertEqual(guards.clean_text("<|channel>thought\nplanning...<channel|>Here is the answer."), "Here is the answer.")
        self.assertEqual(guards.clean_text("Hello <|tool_call> there"), "Hello  there")
        self.assertEqual(guards.clean_text("I thought about it."), "I thought about it.")   # a real sentence is left alone
