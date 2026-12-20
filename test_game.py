import tempfile
import unittest
from pathlib import Path

from game import business, history, initialize, item, post, transaction, play, request, serve, snapshot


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

    def test_auto(self):
        for batch, ordered in [(5, 5), (30, 0)]:
            with transaction(self.path) as db:
                play(db, "buy", qty=2)
                play(db, "rule", qty=batch, threshold=0)
                play(db, "invite")
                play(db, "sale")
                self.assertEqual(item(db,1,0)["stock"], ordered)
                self.assertEqual(business(db)["cash"], 1060 - 40*ordered)
                self.assertEqual(history(db,1,1)["count"], 2 + bool(ordered))
                self.assertEqual(db.execute("SELECT ordered FROM events").fetchone()[0], ordered)
                db.rollback()

    def test_demand(self):
        with transaction(self.path) as db:
            play(db, "rule", qty=6, threshold=2)
            for _ in range(4):
                request(db,1,0,2)
                with self.assertRaises(ValueError):
                    serve(db,1)
                play(db,"skip")
            self.assertEqual(snapshot(db,1)["goods"][0]["next"], 6)
            play(db,"close")
        initialize(self.path)
        with transaction(self.path) as db:
            self.assertEqual(business(db)["day"], 2)
            g = snapshot(db,1)["goods"][0]
            self.assertEqual((g["last_signal"],g["previous"],g["estimate"],g["next"]), (8,2,5,15))
            play(db,"buy",qty=2)
            play(db,"invite")
            play(db,"sale")
            self.assertEqual(item(db,1,0)["stock"], 15)
            before = history(db,1,2)
            play(db,"reset")
            self.assertEqual(snapshot(db,1)["goods"][0]["next"], 6)
            self.assertEqual(item(db,1,0)["stock"], 15)
            self.assertEqual(before, history(db,1,2))

    def test_local_goods(self):
        with transaction(self.path) as db:
            play(db, "simulate", qty=3)
            play(db, "expand")
            play(db, "expand")
            for shop, name, amounts in [(1,"Водка",[1]), (2,"Кофе",[1,2,1]), (3,"Мороженое",[2,3])]:
                self.assertEqual(item(db,shop,6)["name"], name)
                orders = []
                play(db,"buy",shop,6,5)
                play(db,"rule",shop,6,2,10)
                for _ in range(10):
                    play(db,"invite",shop)
                    visitor = db.execute("SELECT * FROM visitors WHERE shop=?", (shop,)).fetchone()
                    if visitor["product"] == 6:
                        orders.append(visitor["qty"])
                        play(db,"sale",shop)
                    else:
                        play(db,"skip",shop)
                self.assertEqual(orders, amounts)
                self.assertEqual(history(db,4,4,shop,"auto",name)["count"],len(orders))
            play(db,"close")
            play(db,"simulate")
            for shop, units in [(1,6),(2,18),(3,44)]:
                self.assertEqual(item(db,shop,6)["last_signal"],units)
                rows = history(db,5,5,kind="sale",search=item(db,shop,6)["name"])["rows"]
                self.assertEqual({r["shop"] for r in rows}, {shop})
                self.assertEqual(sum(r["qty"] for r in rows), units)

    def test_clock_and_weather(self):
        with transaction(self.path) as db:
            play(db,"simulate",qty=5)
            play(db,"expand")
            play(db,"expand")
            def cycle(shop):
                count = 0
                for _ in range(10):
                    play(db,"invite",shop)
                    count += db.execute("SELECT product FROM visitors").fetchone()[0] == 6
                    play(db,"skip",shop)
                return count
            self.assertEqual(cycle(2),5)
            self.assertEqual(snapshot(db,1)["conditions"]["phase"],1)
            self.assertEqual(cycle(2),3)
            self.assertEqual(cycle(1),1)
            self.assertEqual(snapshot(db,2)["conditions"]["phase"],2)
            self.assertEqual(cycle(1),3)
            self.assertEqual(cycle(3),2)
            with self.assertRaises(ValueError):
                play(db,"advance")
            play(db,"close")
            self.assertEqual(snapshot(db,3)["conditions"]["sky"],"heat")
            self.assertEqual(cycle(3),5)
            play(db,"invite",1)
            before = snapshot(db,1)["visitor"]
            play(db,"advance")
        initialize(self.path)
        with transaction(self.path) as db:
            state = snapshot(db,1)
            self.assertEqual(state["visitor"],before)
            self.assertEqual(state["conditions"]["time"],"Вечер")
            self.assertEqual(state["conditions"]["sky"],"heat")
            play(db,"close")
            self.assertEqual(snapshot(db,1)["conditions"]["sky"],"rain")

    def test_upgrade(self):
        with transaction(self.path) as db:
            play(db,"buy",qty=4)
            play(db,"invite")
            play(db,"rule",threshold=1,qty=3)
            db.execute("DELETE FROM goods WHERE product=6")
            db.execute("DROP TABLE shop_visits")
            before = snapshot(db,1)
        initialize(self.path)
        with transaction(self.path) as db:
            upgraded = snapshot(db,1)
            self.assertEqual(upgraded["goods"].pop()["stock"],0)
            self.assertEqual(upgraded,before)
            play(db,"buy",product=6,qty=2)
        initialize(self.path)
        with transaction(self.path) as db:
            self.assertEqual(item(db,1,6)["stock"],2)
            self.assertEqual(history(db,1,1)["count"],2)

    def test_network(self):
        with transaction(self.path) as db:
            play(db,"simulate",qty=30)
            self.assertGreaterEqual(history(db,1,30)["count"], 1000)
            play(db,"expand")
            play(db,"buy",shop=2,qty=3)
            play(db,"expand")
            self.assertEqual([item(db,s,0)["stock"] for s in (2,3)], [3,0])
            play(db,"simulate",qty=3)
            for start,end,shop in [(1,33,0),(31,32,2),(4,7,1)]:
                report = history(db,start,end,shop)
                rows = []
                for p in range(1, (report["count"]+19)//20+1):
                    page = history(db,start,end,shop,page=p)
                    self.assertEqual(page["delta"], report["delta"])
                    rows.extend(page["rows"])
                self.assertEqual(len(set(r["id"] for r in rows)), report["count"])
                self.assertTrue(all(start<=r["day"]<=end and (not shop or r["shop"]==shop) for r in rows))
                self.assertEqual(sum(r["amount"] for r in rows), report["delta"])
                self.assertEqual(sum(max(0,r["amount"]) for r in rows), report["revenue"])
                milk = history(db,start,end,shop,"sale","МОЛ")
                self.assertTrue(milk["rows"])
                self.assertTrue(all(r["product"]==0 and r["kind"]=="sale" for r in milk["rows"]))
                self.assertEqual(milk["expenses"], report["expenses"])
        initialize(self.path)
        with transaction(self.path, False) as db:
            self.assertEqual(snapshot(db,3)["stage"],3)
