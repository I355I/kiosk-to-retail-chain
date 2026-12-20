import tempfile
import unittest
from pathlib import Path

from game import business, history, initialize, item, post, transaction


class GameTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "test.db"
        initialize(self.path)

    def test_control(self):
        with transaction(self.path) as db:
            post(db, 1, "buy", 0, 10)
            post(db, 1, "sale", 0, 2)
            post(db, 1, "withdraw", None, 100)
            report = history(db, 1, 1)
            self.assertEqual([report[k] for k in ("revenue","expenses","result","withdrawn","delta")],
                             [140,400,-260,100,-360])
            self.assertEqual([(r["units"], r["amount"]) for r in report["rows"]],
                             [(0,-100),(-2,140),(10,-400)])
            self.assertEqual(item(db,1,0)["stock"], 8)
            self.assertEqual(business(db)["cash"], 640)

    def test_rejections(self):
        with transaction(self.path) as db:
            for kind, qty in [("sale",1),("buy",26),("withdraw",1001)]:
                with self.assertRaises(ValueError):
                    post(db, 1, kind, 0, qty)
                self.assertEqual(item(db,1,0)["stock"], 0)
                self.assertEqual(business(db)["cash"], 1000)
                self.assertEqual(history(db,1,1)["count"], 0)
