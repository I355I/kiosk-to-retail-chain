import sqlite3
from contextlib import closing, contextmanager

CATALOG = [
    ("Молоко", 40, 70), ("Хлеб", 25, 45), ("Яблоко", 15, 30),
    ("Сок", 50, 90), ("Сыр", 90, 150), ("Шоколад", 60, 110),
]
SCHEMA = """
CREATE TABLE IF NOT EXISTS business(
 id INTEGER PRIMARY KEY CHECK(id=1), cash INTEGER CHECK(cash>=0), day INTEGER,
 stage INTEGER, visits INTEGER DEFAULT 0);
INSERT OR IGNORE INTO business(id,cash,day,stage) VALUES(1,1000,1,1);
CREATE TABLE IF NOT EXISTS goods(
 shop INTEGER, product INTEGER, name TEXT, cost INTEGER, price INTEGER,
 stock INTEGER DEFAULT 0 CHECK(stock>=0), threshold INTEGER, batch INTEGER DEFAULT 5,
 signal INTEGER DEFAULT 0, estimate REAL DEFAULT 2, previous REAL, last_signal INTEGER,
 PRIMARY KEY(shop,product));
CREATE TABLE IF NOT EXISTS ledger(
 id INTEGER PRIMARY KEY, day INTEGER, shop INTEGER, kind TEXT, product INTEGER,
 qty INTEGER, price INTEGER, units INTEGER, amount INTEGER);
CREATE INDEX IF NOT EXISTS period ON ledger(shop,day);
"""


@contextmanager
def transaction(path, write=True):
    with closing(sqlite3.connect(path, timeout=15)) as db:
        db.row_factory = sqlite3.Row
        with db:
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db


def open_shop(db, shop):
    db.executemany("INSERT INTO goods(shop,product,name,cost,price) VALUES(?,?,?,?,?)",
                   [(shop, i, *row) for i, row in enumerate(CATALOG)])


def initialize(path):
    with transaction(path) as db:
        db.executescript(SCHEMA)
        db.execute("BEGIN IMMEDIATE")
        if not db.execute("SELECT 1 FROM goods").fetchone():
            open_shop(db, 1)


def business(db):
    return db.execute("SELECT * FROM business").fetchone()


def item(db, shop, product):
    row = db.execute("SELECT * FROM goods WHERE shop=? AND product=?", (shop, product)).fetchone()
    if not row:
        raise ValueError("Точка или товар недоступны")
    return row


def post(db, shop, kind, product, qty):
    state = business(db)
    if not 1 <= qty <= 1000000 or not 1 <= shop <= state["stage"]:
        raise ValueError("Проверьте точку и количество (1–1 000 000)")
    if kind == "withdraw":
        product, price, units, amount = None, 1, 0, -qty
    else:
        goods = item(db, shop, product)
        sale = kind == "sale"
        price = goods["price" if sale else "cost"]
        units = -qty if sale else qty
        amount = -units * price
        if goods["stock"] + units < 0:
            raise ValueError(f'Не хватает товара. В наличии {goods["stock"]} шт., нужно {qty}')
    if state["cash"] + amount < 0:
        raise ValueError(f'Не хватает денег. В кассе {state["cash"]} ₽, нужно {-amount} ₽')
    db.execute("UPDATE business SET cash=cash+?", (amount,))
    db.execute("UPDATE goods SET stock=stock+? WHERE shop=? AND product=?", (units, shop, product))
    db.execute("""INSERT INTO ledger(day,shop,kind,product,qty,price,units,amount)
                  VALUES(?,?,?,?,?,?,?,?)""",
               (state["day"], shop, kind, product, qty, price, units, amount))
    return amount


def history(db, start, end, shop=0, kind="", search="", page=1):
    if start > end:
        raise ValueError("Начало периода позже конца")
    where = " FROM ledger l LEFT JOIN goods g USING(shop,product) WHERE day BETWEEN ? AND ?"
    args = [start, end]
    if shop:
        where += " AND shop=?"
        args.append(shop)
    revenue, expenses, out, delta = db.execute("""
        SELECT total_amount, costs, taken, change FROM (
        SELECT coalesce(sum(amount) FILTER(WHERE kind='sale'),0) total_amount,
               coalesce(-sum(amount) FILTER(WHERE kind IN ('buy','auto')),0) costs,
               coalesce(-sum(amount) FILTER(WHERE kind='withdraw'),0) taken,
               coalesce(sum(amount),0) change""" + where + ")", args).fetchone()
    if kind:
        where += " AND kind=?"
        args.append(kind)
    if search.strip():
        where += " AND instr(lower_ru(name),?)>0"
        db.create_function("lower_ru", 1, lambda s: (s or "").casefold())
        args.append(search.strip().casefold())
    count = db.execute("SELECT count(*)" + where, args).fetchone()[0]
    rows = db.execute("SELECT l.*,g.name" + where + " ORDER BY id DESC LIMIT 20 OFFSET ?",
                      [*args, (page-1)*20])
    return dict(revenue=revenue, expenses=expenses, result=revenue-expenses,
                withdrawn=out, delta=delta, count=count, rows=list(map(dict, rows)))
