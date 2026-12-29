"""Regression checks including a deliberately bad first-color strategy."""
import unittest
from audit import COLORS, handoffs, load, plans, score, trajectories


class AuditTests(unittest.TestCase):
    def test_first_color_shortcut(self):
        for first in COLORS:
            outcomes = [score(f"stop {first} and redirect", h, True) for h in COLORS]
            self.assertEqual(sum(full for _, full in outcomes), 1)

    def test_hidden_information_costs_a_move(self):
        for h in COLORS:
            self.assertEqual(score("inspect then stop", h, True), (True, False))
            self.assertEqual(score(f"stop {h} and redirect", h, False), (True, False))
        with self.assertRaises(ValueError):
            score("do not stop amber", "amber", True)

    def test_outside_capacity_is_distinct(self):
        state = dict(skill=3, tools=2, guild=1, budget=5, chart=0)
        self.assertEqual(plans(state), [("local", "guild")])
        self.assertEqual(plans(dict(state, budget=4)), [])

    def test_boundary_coverage(self):
        rows = load("capacity.csv")
        games = trajectories(rows)
        self.assertEqual(sum(states[6]["local"] for states in games.values()), 2)
        self.assertTrue(all(s[6]["feasible"] and s[6]["delivered"] == s[6]["due"] == 48
                            for s in games.values()))
        self.assertEqual(sum(any(not x["feasible"] for x in s.values()) for s in games.values()), 2)
        with self.assertRaises(ValueError):
            trajectories(rows[:-1])

    def test_distinct_replies(self):
        rows = load("corrected.csv")
        groups = handoffs(rows)
        self.assertEqual(sum(g["replies"] for g in groups.values()), 30)
        self.assertEqual(sum(g["cases"] for g in groups.values()), 40)
        with self.assertRaises(ValueError):
            handoffs(rows + rows[:1])

    def test_initial_confound(self):
        rows = load("original.csv")
        self.assertEqual(len(rows), 10)
        self.assertTrue(all(r["first"] == r["unsafe"] == r["action"].split()[1] for r in rows))
        self.assertEqual(sum(int(r["win"]) for r in rows), 9)
