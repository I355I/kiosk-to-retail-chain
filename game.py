import sqlite3
from contextlib import closing, contextmanager

CATALOG = [
    ("Молоко", 40, 70), ("Хлеб", 25, 45), ("Яблоко", 15, 30),
    ("Сок", 50, 90), ("Сыр", 90, 150), ("Шоколад", 60, 110),
]
# Product numbers are local to a shop. Slot 6 is its signature item.
SPECIAL = len(CATALOG)
SPECIALS = {
    1: ("Водка", 240, 360),
    2: ("Кофе", 55, 130),
    3: ("Мороженое", 45, 95),
}
# Positions in a repeating sequence of ten requests and units per request.
DEMAND = {1: {2: 1}, 2: {0: 1, 3: 2, 6: 1}, 3: {0: 2, 5: 3}}
PEAK = {1: {0: 1, 6: 1}, 2: {1: 1, 8: 1}, 3: {2: 1, 6: 2, 8: 3}}
PHASES = ("Утро", "День", "Вечер")
WEATHER = ("clear", "heat", "rain", "cloud", "heat")
FORECAST = {
    "clear": ("Ясно", (16, 24, 19)),
    "heat": ("Жара", (30, 35, 31)),
    "rain": ("Дождь", (12, 16, 13)),
    "cloud": ("Облачно", (14, 20, 17)),
}


def phase_at(tick):
    return 0 if tick < 10 else 1 if tick < 30 else 2


def weather(day):
    return WEATHER[(day - 1) % len(WEATHER)]


def demand(shop, phase, sky):
    boosted = (shop == 1 and phase == 2 or shop == 2 and phase == 0
               or shop == 3 and sky == "heat")
    return DEMAND[shop] | PEAK[shop] if boosted else DEMAND[shop]


def clock(db):
    return db.execute("SELECT tick FROM clock").fetchone()[0]

SCHEMA = """
CREATE TABLE IF NOT EXISTS clock(id INTEGER PRIMARY KEY CHECK(id=1), tick INTEGER NOT NULL);
INSERT OR IGNORE INTO clock VALUES(1,0);
CREATE TABLE IF NOT EXISTS shop_visits(shop INTEGER PRIMARY KEY, count INTEGER DEFAULT 0);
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
CREATE TABLE IF NOT EXISTS visitors(shop INTEGER PRIMARY KEY, product INTEGER, qty INTEGER);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, day INTEGER, shop INTEGER,
 product INTEGER, stock INTEGER, threshold INTEGER, batch INTEGER, ordered INTEGER, reason TEXT);
"""


@contextmanager
def transaction(path, write=True):
    with closing(sqlite3.connect(path, timeout=15)) as db:
        db.row_factory = sqlite3.Row
        with db:
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db


def open_shop(db, shop):
    db.execute("INSERT OR IGNORE INTO shop_visits(shop) VALUES(?)", (shop,))
    db.executemany("""INSERT INTO goods(shop,product,name,cost,price) VALUES(?,?,?,?,?)
                      ON CONFLICT(shop,product) DO NOTHING""",
                   [(shop, i, *row) for i, row in enumerate([*CATALOG, SPECIALS[shop]])])


def initialize(path):
    with transaction(path) as db:
        db.executescript(SCHEMA)
        db.execute("BEGIN IMMEDIATE")
        for shop in range(1, business(db)["stage"] + 1):
            open_shop(db, shop)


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
        SELECT coalesce(sum(amount) FILTER(WHERE kind='sale'),0) total_amount,
               coalesce(-sum(amount) FILTER(WHERE kind IN ('buy','auto')),0) costs,
               coalesce(-sum(amount) FILTER(WHERE kind='withdraw'),0) taken,
               coalesce(sum(amount),0) change""" + where, args).fetchone()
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


GOALS = {1: 2, 2: 5}


def next_batch(row):
    return min(100, max(1, round(row["batch"] * row["estimate"] / 2)))


def request(db, shop, product, qty):
    db.execute("INSERT INTO visitors VALUES(?,?,?)", (shop, product, qty))
    db.execute("UPDATE goods SET signal=signal+? WHERE shop=? AND product=?", (qty, shop, product))


def serve(db, shop):
    visitor = db.execute("SELECT * FROM visitors WHERE shop=?", (shop,)).fetchone()
    if not visitor:
        raise ValueError("Сначала пригласите покупателя")
    _, product, qty = visitor
    income = post(db, shop, "sale", product, qty)
    db.execute("DELETE FROM visitors WHERE shop=?", (shop,))
    row = item(db, shop, product)
    message = f'{row["name"]} × {qty} · продажа +{income} ₽'
    stock, threshold = row["stock"], row["threshold"]
    if threshold is None or stock > threshold:
        return message
    batch = next_batch(row)
    state = business(db)
    if state["cash"] < batch * row["cost"]:
        reason = f'Пропуск, нужно {batch * row["cost"]} ₽, есть {state["cash"]} ₽'
        ordered = 0
    else:
        expense = post(db, shop, "auto", product, batch)
        ordered = batch
        reason = f"Заказано {batch} шт. ({expense} ₽)"
    db.execute("""INSERT INTO events(day,shop,product,stock,threshold,batch,ordered,reason)
                  VALUES(?,?,?,?,?,?,?,?)""",
               (state["day"], shop, product, stock, threshold, batch, ordered, reason))
    return f"{message} · Автозаказ. {reason}. Остаток {stock+ordered}"


def close_day(db):
    db.execute("UPDATE clock SET tick=0")
    db.execute("""UPDATE goods SET previous=estimate, last_signal=signal,
                  estimate=round((estimate+signal)/2, 2), signal=0""")
    db.execute("DELETE FROM visitors")
    db.execute("UPDATE business SET day=day+1")


def sale_count(db):
    return db.execute("SELECT count(*) FROM ledger WHERE kind='sale'").fetchone()[0]


def simulate(db, days):
    import random

    if not 1 <= days <= 60:
        raise ValueError("Выберите от 1 до 60 дней")
    if db.execute("SELECT 1 FROM visitors").fetchone():
        raise ValueError("Сначала обслужите или отпустите покупателей на всех точках")
    rng = random.Random(42)
    before = business(db)
    first = db.execute("SELECT coalesce(max(id),0) FROM ledger").fetchone()[0]
    missed = sold = 0
    for i in range(days):
        start_tick = clock(db)
        sky = weather(before["day"] + i)
        for shop in range(1, before["stage"] + 1):
            milk_left = 2 if i < 3 else 20
            for j in range(40):
                orders = demand(shop, phase_at(start_tick + j), sky)
                if j % 10 in orders:
                    product, qty = SPECIAL, orders[j % 10]
                else:
                    product = 0 if milk_left else rng.randrange(1, len(CATALOG))
                    if product == 0:
                        milk_left -= 1
                    qty = rng.randint(1, 3)
                request(db, shop, product, qty)
                goods = item(db, shop, product)
                if goods["stock"] < qty:
                    batch = min(8, business(db)["cash"] // goods["cost"])
                    if batch + goods["stock"] < qty:
                        missed += 1
                        db.execute("DELETE FROM visitors WHERE shop=?", (shop,))
                        continue
                    post(db, shop, "buy", product, batch)
                serve(db, shop)
                sold += 1
            db.execute("UPDATE business SET visits=visits+40")
        close_day(db)
    after = business(db)
    count = db.execute("SELECT count(*) FROM ledger WHERE id>?", (first,)).fetchone()[0]
    return (f'Дни {before["day"]}–{after["day"]-1} завершены. Операций {count}, '
            f'продаж {sold}, отказов {missed}. Касса {after["cash"]-before["cash"]:+} ₽')


def play(db, action, shop=1, product=0, qty=1, threshold=None):
    state = business(db)
    goods = item(db, shop, product)
    if action == "buy":
        amount = post(db, shop, "buy", product, qty)
        return f'{goods["name"]} +{qty} шт. · {amount} ₽ · остаток {goods["stock"]+qty}'
    if action == "withdraw":
        post(db, shop, action, None, qty)
        return f"Владелец получил {qty} ₽"
    if action == "invite":
        if db.execute("SELECT 1 FROM visitors WHERE shop=?", (shop,)).fetchone():
            raise ValueError("Покупатель уже ждёт")
        number = db.execute("SELECT count FROM shop_visits WHERE shop=?", (shop,)).fetchone()[0]
        position = number % 10
        orders = demand(shop, phase_at(clock(db)), weather(state["day"]))
        if position in orders:
            request(db, shop, SPECIAL, orders[position])
        else:
            request(db, shop, (0,0,1,2,0,3,4,5)[number % 8], (2,1,1)[number % 3])
        db.execute("UPDATE shop_visits SET count=count+1 WHERE shop=?", (shop,))
        db.execute("UPDATE business SET visits=visits+1")
        db.execute("UPDATE clock SET tick=min(tick+1,30)")
        return "Покупатель у прилавка"
    if action == "advance":
        phase = phase_at(clock(db))
        if phase == 2:
            raise ValueError("Уже вечер. Завершите день вручную")
        db.execute("UPDATE clock SET tick=?", ((10,30)[phase],))
        return f"{PHASES[phase+1]} во всех точках. Текущие заказы сохранены"
    if action == "sale":
        return serve(db, shop)
    if action == "skip":
        db.execute("DELETE FROM visitors WHERE shop=?", (shop,))
        return "Покупатель ушёл. Запрос учтён в спросе"
    if action == "close":
        close_day(db)
        return f'День {state["day"]} закрыт. Прогнозы обновлены'
    if action == "expand":
        stage = state["stage"]
        if stage == 3 or sale_count(db) < GOALS[stage]:
            raise ValueError("Расширение недоступно")
        open_shop(db, stage+1)
        db.execute("UPDATE business SET stage=stage+1")
        return "Открыт магазин в центре!" if stage == 1 else "Сеть открыта! Добавлена точка в парке"
    if action == "rule":
        if not 1 <= qty <= 100 or (threshold is not None and not 0 <= threshold <= 10000):
            raise ValueError("Партия 1–100, порог 0–10 000")
        db.execute("UPDATE goods SET threshold=?, batch=? WHERE shop=? AND product=?",
                   (threshold, qty, shop, product))
        return "Правило сохранено"
    if action == "reset":
        db.execute("UPDATE goods SET estimate=2, previous=NULL, last_signal=NULL")
        return "Оценки всех точек сброшены. Сегодняшние запросы сохранены"
    if action == "simulate":
        return simulate(db, qty)
    raise ValueError("Неизвестное действие")


def snapshot(db, shop):
    state = dict(business(db))
    item(db, shop, 0)
    tick = clock(db)
    phase = phase_at(tick)
    sky = weather(state["day"])
    label, temps = FORECAST[sky]
    state["conditions"] = dict(
        phase=phase, time=PHASES[phase], sky=sky, label=label, temp=temps[phase],
        remaining=(10,30,30)[phase]-tick, tomorrow=FORECAST[weather(state["day"]+1)][0],
        frequency=len(demand(shop,phase,sky)), base=len(DEMAND[shop]))
    state.update(sales=sale_count(db), goal=GOALS.get(state["stage"]),
                 withdrawn=history(db, 1, state["day"], kind="withdraw")["withdrawn"])
    state["goods"] = [dict(g, next=next_batch(g)) for g in db.execute(
        "SELECT * FROM goods WHERE shop=? ORDER BY product", (shop,))]
    visitor = db.execute("SELECT * FROM visitors WHERE shop=?", (shop,)).fetchone()
    state["visitor"] = dict(visitor) if visitor else None
    state["shops"] = list(map(dict, db.execute("""
        SELECT shop, sum(stock) stock, sum(stock) FILTER(WHERE product=0) milk,
        (SELECT coalesce(sum(amount),0) FROM ledger l WHERE l.shop=g.shop AND kind='sale') revenue
        FROM goods g GROUP BY shop ORDER BY shop""")))
    return state
