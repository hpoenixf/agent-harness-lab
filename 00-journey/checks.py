"""Synthetic regression cases for the journey appendices. Standard library only."""
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory


DATA = json.loads(Path(__file__).with_name("cases.json").read_text(encoding="utf8"))


def collect(parts):
    """One reply per call. The first chunk at each position must carry an ID."""
    slots = {}
    for pos, key, fragment in parts:
        if pos not in slots:
            if key is None:
                raise ValueError("missing initial id")
            slots[pos] = (key, [])
        original, chunks = slots[pos]
        if key is not None and original != key:
            raise ValueError("conflicting id")
        chunks.append(fragment)
    return {pos: (key, json.loads("".join(chunks)))
            for pos, (key, chunks) in slots.items()}


def replay(limit, missing):
    """Synthetic task needs four lookups, then a separate answer request."""
    seen = []
    for turn in range(1, limit):
        number = min(turn, 4)
        if not (missing and number == 4):
            seen.append(number)
        if 4 in seen:
            break
    return turn + 1, set(range(1, 5)) - set(seen)


class Journey(unittest.TestCase):
    def test_keyword(self):
        # Replay the first rule in chapter 4 before trying a blanket switch to quotes.
        query = DATA["keyword"]["query"]
        legacy_route = lambda text: "查持仓" if "黄金" in text else "其他"
        self.assertEqual(legacy_route(query), "查持仓")
        self.assertNotEqual(legacy_route(query), "查行情")
        cases = DATA["keyword"]["cases"]
        legacy = ["历史行情" if "黄金" in q else "其他" for q, _ in cases]
        self.assertEqual([q for (q, want), got in zip(cases, legacy) if want != got],
                         [cases[0][0], cases[2][0]])

    def test_evidence(self):
        tables = {k: set(DATA["evidence"][k]) for k in ("A", "B")}
        def compare():
            if not all(k in tables for k in ("A", "B")):
                return None
            return tables["A"] & tables["B"]
        self.assertFalse(any("重合" in s for s in tables.values()))
        self.assertEqual(compare(), {"乙"})
        del tables["B"]
        self.assertIsNone(compare())
        tables["B"] = set(DATA["evidence"]["other"])
        self.assertEqual(compare(), set())

    def test_fragments(self):
        first, middle, last = DATA["fragments"]
        result = collect([first, middle, last])
        self.assertEqual(result[0], (7, {"file": "样表", "page": 2}))
        self.assertEqual(result[1], (8, {"page": 3}))
        for bad in ([last], [first, (0, 9, last[2])], [first]):
            with self.assertRaises(ValueError):
                collect(bad)

    def test_context(self):
        sent = DATA["context"]
        def repeats(rows):
            items = [item for row in rows for item in row]
            return len(items) - len(set(items))
        self.assertEqual(repeats(sent), 3)
        self.assertEqual(repeats(sent + [sent[-1]]), 6)

    def test_followup(self):
        # A short reply needs the original order, even after the first lookup.
        def other(history):
            menu = next((v for k, v in history if k == "menu"), None)
            choice = next((v for k, v in history if k == "choice"), None)
            return menu[2 - choice] if menu and choice in (1, 2) else "ask"
        for order in DATA["followup"]:
            log = [("menu", order), ("choice", 2), ("result", order[1])]
            self.assertEqual(other(log[-2:]), "ask")
            self.assertEqual(other(log), order[0])
            self.assertEqual(other([log[0], ("choice", 1)]), order[1])
            self.assertEqual(other(log[:1] + log[1:2]), order[0])

    def test_wait(self):
        # Synthetic elapsed milliseconds. A progress message stops only one clock.
        def times(events):
            return events[0][0], next((t for t, kind in events if kind == "answer"), None)
        solo = times(DATA["wait"]["solo"])
        busy = times(DATA["wait"]["busy"])
        self.assertLess(busy[0], solo[0])
        self.assertGreater(busy[1], solo[1])
        self.assertEqual(times(DATA["wait"]["busy"][:1]), (120, None))

    def test_alert_queue(self):
        # FIFO, one job per slot. Distinct alerts do not imply distinct questions.
        def ahead(automatic):
            queue = []
            notifications = set()
            for alert in range(DATA["alert_queue"]):
                notifications.add(alert)
                if automatic:
                    queue.append(("extra", alert))
            queue.extend([("chat", 1), ("subscribed", 2)])
            return len(notifications), queue.index(("chat", 1)), queue[-1]
        self.assertEqual(ahead(True), (40, 40, ("subscribed", 2)))
        self.assertEqual(ahead(False), (40, 0, ("subscribed", 2)))

    def test_silent(self):
        def run(day, muted_day, enabled):
            return enabled, enabled and day != muted_day
        self.assertEqual(run(*DATA["silent"][0]), (True, False))
        self.assertEqual(run(*DATA["silent"][1]), (True, True))
        self.assertEqual(run(*DATA["silent"][2]), (False, False))

    def test_paraphrase(self):
        # Fixed synthetic replies. Do not drop missing answers from the denominator.
        questions = DATA["paraphrase"]
        def score(replies):
            return sum(replies.get(q) == "cost" for q in questions), len(questions)
        first = {questions[0]: "cost", questions[1]: "ask"}
        second = dict.fromkeys(questions, "cost")
        self.assertEqual(score(first), (1, 2))
        self.assertEqual(score({questions[0]: "cost"}), (1, 2))
        self.assertEqual(score(second), (2, 2))

    def test_partial_write(self):
        with TemporaryDirectory() as root:
            body, source = Path(root, "body"), Path(root, "source")
            report, old, fresh = [s.encode() for s in DATA["partial_write"]]
            source.write_bytes(old)
            body.write_bytes(report)
            with self.assertRaises(FileExistsError):
                with source.open("xb") as out:
                    out.write(fresh)
            recovered = Path(root, "source-2")
            recovered.write_bytes(fresh)
            self.assertEqual((body.read_bytes(), source.read_bytes(), recovered.read_bytes()),
                             (report, old, fresh))

    def test_download(self):
        allowed = {"A"}
        def fetch(user, ticket, now):
            owner, expires = ticket
            return user == owner and user in allowed and now < expires
        ticket = DATA["download"]
        allowed.clear()
        self.assertFalse(fetch("A", ticket, 20))
        allowed.update(["A", "B"])
        self.assertFalse(fetch("B", ticket, 20))
        self.assertFalse(fetch("A", ticket, 70))
        self.assertTrue(fetch("A", ("A", 130), 70))

    def test_rounds(self):
        self.assertEqual(replay(*DATA["rounds"][0]), (4, {4}))
        self.assertEqual(replay(*DATA["rounds"][1]), (12, {4}))
        self.assertEqual(replay(*DATA["rounds"][2]), (5, set()))


if __name__ == "__main__":
    unittest.main(verbosity=2)
