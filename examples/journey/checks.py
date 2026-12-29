"""Synthetic regression cases for the journey appendices. Standard library only."""
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory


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
        query = "查一下今天的黄金价格。"
        legacy_route = lambda text: "查持仓" if "黄金" in text else "其他"
        self.assertEqual(legacy_route(query), "查持仓")
        self.assertNotEqual(legacy_route(query), "查行情")
        cases = [("黄金周旅游客流", "旅游"), ("去年黄金周金价", "历史行情"),
                 ("黄金周前黄金基金赎回到账", "赎回规则")]
        legacy = ["历史行情" if "黄金" in q else "其他" for q, _ in cases]
        self.assertEqual([q for (q, want), got in zip(cases, legacy) if want != got],
                         [cases[0][0], cases[2][0]])

    def test_evidence(self):
        tables = {"A": {"甲", "乙"}, "B": {"乙", "丙"}}
        def compare():
            if not all(k in tables for k in ("A", "B")):
                return None
            return tables["A"] & tables["B"]
        self.assertFalse(any("重合" in s for s in tables.values()))
        self.assertEqual(compare(), {"乙"})
        del tables["B"]
        self.assertIsNone(compare())
        tables["B"] = {"丁"}
        self.assertEqual(compare(), set())

    def test_fragments(self):
        first = (0, 7, '{"file":"样表",')
        last = (0, None, '"page":2}')
        result = collect([first, (1, 8, '{"page":3}'), last])
        self.assertEqual(result[0], (7, {"file": "样表", "page": 2}))
        self.assertEqual(result[1], (8, {"page": 3}))
        for bad in ([last], [first, (0, 9, last[2])], [first]):
            with self.assertRaises(ValueError):
                collect(bad)

    def test_context(self):
        sent = [["A"], ["A", "B"], ["A", "B", "C"]]
        def repeats(rows):
            items = [item for row in rows for item in row]
            return len(items) - len(set(items))
        self.assertEqual(repeats(sent), 3)
        self.assertEqual(repeats(sent + [sent[-1]]), 6)

    def test_partial_write(self):
        with TemporaryDirectory() as root:
            body, source = Path(root, "body"), Path(root, "source")
            source.write_bytes(b"older source")
            body.write_bytes(b"report")
            with self.assertRaises(FileExistsError):
                with source.open("xb") as out:
                    out.write(b"new source")
            recovered = Path(root, "source-2")
            recovered.write_bytes(b"new source")
            self.assertEqual((body.read_bytes(), source.read_bytes(), recovered.read_bytes()),
                             (b"report", b"older source", b"new source"))

    def test_download(self):
        allowed = {"A"}
        def fetch(user, ticket, now):
            owner, expires = ticket
            return user == owner and user in allowed and now < expires
        ticket = ("A", 60)
        allowed.clear()
        self.assertFalse(fetch("A", ticket, 20))
        allowed.update(["A", "B"])
        self.assertFalse(fetch("B", ticket, 20))
        self.assertFalse(fetch("A", ticket, 70))
        self.assertTrue(fetch("A", ("A", 130), 70))

    def test_rounds(self):
        self.assertEqual(replay(4, False), (4, {4}))
        self.assertEqual(replay(12, True), (12, {4}))
        self.assertEqual(replay(12, False), (5, set()))


if __name__ == "__main__":
    unittest.main(verbosity=2)
