"""Mock people whose right answers are known: what each payment was, what was odd, what came next.

Each person is a script of salary, bills and habits, played for 17 months. The analysis sees
everything up to `as_of`; the months after it are the right answer for the forecast. Oddities are
planted on purpose, next to look-alikes that are perfectly normal.

Local shops and people's names here are never used to train the category model.
"""
import json
import random
from dataclasses import dataclass, field
from datetime import date, timedelta
from pathlib import Path
from typing import Dict, List, NamedTuple, Optional, Tuple

import pandas as pd

from app.ml.narrations import narrate

START = date(2025, 11, 1)
MONTHS = 17

# name, category, channel, note
LOCAL_SHOPS = {
    "Eating Out": ["Hotel Nalapaka", "Mane Oota", "Shanmukha Upahar", "Kabab Corner", "Momo Point", "Idli Junction", "Ganga Lassi Bar", "Filter Kaapi Katte", "Burma Burma", "Punjabi Rasoi"],
    "Groceries": ["Nandini Milk Booth", "Fresh Basket", "Sabji Mandi Raju", "Ashirvad Provision", "Daily Needs", "Organic Mandya", "Rythu Bazaar", "Kaveri Condiments", "Egg House", "Peoples Mart"],
    "Transport": ["Sri Durga Fuel Point", "HP Petrol Bunk", "Suresh Auto Works", "Speedy Car Wash", "KSRTC", "Metro Card Topup", "Bike Point Service"],
    "Shopping": ["Kalamandir", "Trendz Mens Wear", "Mobile Planet", "Shoe Palace", "Home Needs Steel", "Sapna Book House", "Little Kids Wear", "Decor World"],
    "Health": ["Wellcare Medicos", "Dr Shetty Clinic", "Smile Dentistry", "City Scan Centre", "Vision Eye Hospital", "Arogya Drugs"],
    "Entertainment": ["Urvashi Theatre", "Play Arena", "Lakeview Movies", "Strike Zone Bowling"],
}
# Only the held-back people go to these. They were written before the model's word lists were
# widened, and their individual misses haven't been looked at.
HELD_BACK_SHOPS = {
    "Eating Out": ["Udupi Sagar", "Paratha Plaza", "Cream Stone", "Bhai Bhai Hotel", "Sri Guru Kottureshwara", "Dosa Camp", "Ambur Star Biriyani", "Leon Grill", "Tea Villa", "Truffles"],
    "Groceries": ["Namdharis Fresh", "Amma Vegetable Cart", "Ramesh General Stores", "Pulses and More", "Morning Milk Agency", "Bismillah Chicken", "Nature Fresh Organics", "Sri Balaji Kirani", "Star Hyper Bazaar", "Suguna Daily Fresh"],
    "Transport": ["Vinayaka Service Station", "Nayara Pump Hebbal", "TSRTC Bus Pass", "Hyderabad Metro", "Ravi Tyre Works", "Quick Ride", "Shell Station"],
    "Shopping": ["Chennai Silks", "Bata Showroom", "Sangeetha Mobiles", "Max Fashion", "Pothys", "Kids World", "Royal Furnitures", "Landmark Books"],
    "Health": ["Trust Chemist Druggist", "Sakra World", "Dr Batras", "Noble Pharma", "Sparsh Hospital", "Lifeline Labs"],
    "Entertainment": ["Prasads Multiplex", "Gopalan Cinemas", "Fun City", "Turf Town"],
}
KNOWN_SHOPS = {
    "Food Delivery": ["Swiggy", "Zomato", "EatSure", "Dominos"],
    "Eating Out": ["Chai Point", "Starbucks", "KFC", "Theobroma"],
    "Groceries": ["Blinkit", "Zepto", "BigBasket", "DMart"],
    "Transport": ["Uber", "Rapido", "Indian Oil", "Namma Metro"],
    "Shopping": ["Amazon", "Flipkart", "Myntra", "Croma"],
    "Health": ["Apollo Pharmacy", "MedPlus", "Pharmeasy"],
    "Entertainment": ["BookMyShow", "PVR"],
    "Travel": ["IRCTC", "MakeMyTrip", "RedBus"],
}
# Payments a month, and the usual range of one payment.
PACE: Dict[str, Tuple[float, int, int]] = {
    "Food Delivery": (6, 160, 620),
    "Eating Out": (9, 40, 480),
    "Groceries": (8, 80, 1300),
    "Transport": (8, 40, 650),
    "Shopping": (2.5, 250, 3200),
    "Health": (1, 120, 1500),
    "Entertainment": (1, 200, 1100),
    "Travel": (0.4, 400, 4500),
}


class Bill(NamedTuple):
    name: str
    category: str
    channel: str
    day: int
    amount: int
    note: str = "Payment"
    every: int = 1  # months
    swing: float = 0.0  # how much the amount moves about


@dataclass
class Person:
    id: str
    style: str
    salary: int
    payday: int
    bills: List[Bill]
    scale: float = 1.0
    # Share of everyday payments that go to small local shops.
    local: float = 0.4
    friends: float = 3
    cash: float = 1.5
    freelance: bool = False
    festival: bool = True
    shops: Dict[str, List[str]] = field(default_factory=lambda: LOCAL_SHOPS)


class Oddity(NamedTuple):
    kind: str
    txn_id: Optional[int]
    category: str
    month: str


@dataclass
class Statement:
    person: Person
    as_of: date
    seen: pd.DataFrame
    after: pd.DataFrame
    odd: List[Oddity] = field(default_factory=list)


def _names() -> Dict[str, List[str]]:
    return json.loads(Path(__file__).with_name("names.json").read_text(encoding="utf-8"))


def _month(i: int) -> date:
    m = START.month - 1 + i
    return date(START.year + m // 12, m % 12 + 1, 1)


def play(p: Person, seed: int, as_of: date, odd_kinds: Tuple[str, ...]) -> Statement:
    rng = random.Random(f"{p.id}/{seed}")
    names = _names()
    friends = [f"{rng.choice(names['first'])} {rng.choice(names['last'])}" for _ in range(5)]
    haunts = {c: (rng.sample(k, min(3, len(k))), rng.sample(p.shops.get(c, k), min(4, len(p.shops.get(c, k))))) for c, k in KNOWN_SHOPS.items()}
    rows: List[dict] = []

    def add(on: date, amount: float, name: str, category: str, channel: str, note: str = "Payment", direction: str = "debit") -> int:
        rows.append(
            {
                "id": len(rows),
                "date": on,
                "amount": float(round(amount)),
                "direction": direction,
                "narration": narrate(p.style, name, channel, rng, note, direction),
                "category": category,
                "payee": name,
                "channel": channel,
                "note": note,
            }
        )
        return len(rows) - 1

    for i in range(MONTHS):
        first = _month(i)
        length = (_month(i + 1) - first).days
        on = lambda day: first + timedelta(days=min(day, length) - 1)
        any_day = lambda: on(rng.randint(1, length))
        if p.freelance:
            for _ in range(rng.randint(1, 4)):
                add(any_day(), rng.uniform(0.15, 0.6) * p.salary, rng.choice(("Studio Nine", "Kite Media", "Upwork Escrow")), "Income", "transfer", direction="credit")
        else:
            add(on(p.payday), p.salary, "Salary Nextleap Technologies", "Income", "transfer", direction="credit")
        for b in p.bills:
            if i % b.every == 0:
                add(on(min(28, b.day + rng.randint(0, 2))), b.amount * (1 + rng.uniform(-b.swing, b.swing)), b.name, b.category, b.channel, b.note)
        for category, (pace, low, high) in PACE.items():
            # A festival month is dearer for everyone. That isn't odd.
            busy = 1.35 if p.festival and first.month == 10 and category in ("Shopping", "Travel") else 1.0
            pace = pace * busy * rng.uniform(0.8, 1.2)
            count = int(pace) + (rng.random() < pace % 1)
            for _ in range(count):
                known, local = haunts[category]
                shop = rng.choice(local if rng.random() < p.local and category in p.shops else known)
                add(any_day(), rng.triangular(low, high * p.scale, low + (high * p.scale - low) * 0.25), shop, category, rng.choice(("upi", "upi", "card")))
        for _ in range(int(p.friends * rng.uniform(0.6, 1.4))):
            add(any_day(), rng.triangular(100, 1800, 300), rng.choice(friends), "Transfers", "upi")
        for _ in range(int(p.cash) + (rng.random() < p.cash % 1)):
            add(any_day(), rng.choice((500, 1000, 2000, 3000)), "MG Road", "Cash Withdrawal", "cash")
        # Look-alike: two identical small fares or teas on one day are normal.
        if rng.random() < 0.5:
            shop, day = haunts["Transport"][0][0], any_day()
            for _ in range(2):
                add(day, 60, shop, "Transport", "upi")

    odd: List[Oddity] = []
    old = [r for r in rows if r["direction"] == "debit" and r["date"] < as_of]
    recent = lambda r: (as_of - timedelta(days=75)) <= r["date"] <= as_of - timedelta(days=4)
    for kind in odd_kinds:
        when = as_of - timedelta(days=rng.randint(5, 60))
        if kind == "big":  # a familiar shop, several times the usual amount
            shop = rng.choice(haunts["Shopping"][0] + haunts["Groceries"][0])
            category = next(c for c in ("Shopping", "Groceries") if shop in haunts[c][0])
            usual = [r["amount"] for r in old if r["payee"] == shop]
            if len(usual) < 5:
                continue
            at = add(when, max(usual) * rng.uniform(2.2, 4), shop, category, "upi")
        elif kind == "double":  # charged twice
            source = rng.choice([r for r in old if recent(r) and r["amount"] >= 400 and r["category"] not in ("Transfers", "Cash Withdrawal")])
            at = add(source["date"] + timedelta(days=rng.randint(0, 1)), source["amount"], source["payee"], source["category"], source["channel"], source["note"])
            category = source["category"]
        elif kind == "price":  # a fixed bill went up and stayed up
            fixed = [b for b in p.bills if b.swing == 0 and b.every == 1]
            bill = rng.choice(fixed)
            category = bill.category
            after = [r for r in rows if r["payee"] == bill.name and r["date"] >= as_of - timedelta(days=50)]
            by = rng.uniform(1.2, 1.5)
            for r in after:
                r["amount"] = float(round(r["amount"] * by))
            at = after[0]["id"]
        elif kind == "new":  # a large payment to someone never paid before
            category = "Shopping"
            at = add(when, p.salary * rng.uniform(0.35, 0.6), "Orbit Lifestyle Interiors", category, "card")
        else:  # a whole category well above its usual month, in ordinary-sized payments
            month = (as_of.replace(day=1) - timedelta(days=1)).replace(day=1)
            category = rng.choice(("Food Delivery", "Shopping", "Transport"))
            pace, low, high = PACE[category]
            for _ in range(int(pace * 2.5) + 4):
                add(month + timedelta(days=rng.randint(0, 27)), rng.uniform(low, high * p.scale), haunts[category][0][0], category, "upi")
            odd.append(Oddity("surge", None, category, month.strftime("%Y-%m")))
            continue
        odd.append(Oddity(kind, at, category, rows[at]["date"].strftime("%Y-%m")))

    df = pd.DataFrame(rows)
    df["date"] = pd.to_datetime(df["date"])
    df = df.sort_values(["date", "id"], kind="stable").reset_index(drop=True)
    cut = pd.Timestamp(as_of)
    return Statement(p, as_of, df[df["date"] <= cut].reset_index(drop=True), df[df["date"] > cut].reset_index(drop=True), odd)


B = Bill
TUNING = [
    Person("priya", "sbi", 52000, 1, [B("Mahesh Kumar", "Rent", "upi", 3, 14000, "rent"), B("BESCOM", "Utilities", "billpay", 14, 1200, swing=0.35), B("Airtel Prepaid", "Utilities", "upi", 8, 349), B("Netflix", "Subscriptions", "card", 18, 199)]),
    Person("arjun", "hdfc", 78000, 30, [B("Bajaj Finance", "Loans", "mandate", 5, 4520), B("CRED Club", "Card Bills", "upi", 16, 12000, swing=0.5), B("Prestige Property", "Rent", "transfer", 2, 19000), B("ACT Fibernet", "Utilities", "billpay", 9, 942), B("Spotify", "Subscriptions", "card", 21, 119)], scale=1.4),
    Person("vikram", "icici", 125000, 1, [B("LIC Housing Finance", "Loans", "mandate", 5, 34200), B("DAV Public School", "Education", "billpay", 12, 18500, every=3), B("LIC of India", "Insurance", "billpay", 20, 24600, every=12), B("TANGEDCO", "Utilities", "billpay", 18, 3000, every=2, swing=0.3), B("Axis Mutual Fund", "Investments", "mandate", 10, 10000)], scale=1.7, friends=2),
    Person("dev", "hdfc", 90000, 1, [B("Joseph D", "Rent", "upi", 7, 16500, "house rent"), B("Adobe", "Subscriptions", "card", 11, 1915), B("Hathway", "Utilities", "billpay", 26, 825)], freelance=True, scale=1.2),
    Person("meera", "sbi", 41000, 2, [B("Muthoot Finance", "Loans", "mandate", 12, 3890), B("KSEB", "Utilities", "billpay", 20, 900, swing=0.3), B("Vi Postpaid", "Utilities", "billpay", 8, 599)], scale=0.7, local=0.6),
]
# Different people, half of them at banks whose statements the tuning people don't use.
HELD_BACK = [
    Person("ananya", "axis", 64000, 28, [B("Sunrise Mens PG", "Rent", "upi", 4, 11500), B("Jio Postpaid", "Utilities", "upi", 10, 449), B("YouTube", "Subscriptions", "card", 19, 149), B("HDFC Credila", "Loans", "mandate", 6, 8750)], local=0.5),
    Person("rahul", "kotak", 98000, 30, [B("Home Credit", "Loans", "mandate", 4, 6150), B("SBI Card", "Card Bills", "billpay", 18, 16000, swing=0.45), B("Shanti Estates", "Rent", "transfer", 5, 24000), B("Adani Electricity", "Utilities", "billpay", 12, 2100, swing=0.35), B("Groww", "Investments", "mandate", 8, 7500)], scale=1.5),
    Person("lata", "axis", 36000, 3, [B("Mangala Chits", "Investments", "transfer", 15, 5000), B("MSEDCL", "Utilities", "billpay", 22, 850, swing=0.3), B("Vidya Niketan", "Education", "upi", 9, 2500)], scale=0.6, local=0.75, friends=4, cash=3),
    Person("george", "kotak", 145000, 1, [B("Mahindra Finance", "Loans", "mandate", 7, 22340), B("Star Health Insurance", "Insurance", "card", 25, 19800, every=12), B("Mygate Society", "Utilities", "upi", 11, 3800), B("Kuvera", "Investments", "mandate", 5, 15000), B("Netflix", "Subscriptions", "card", 14, 649)], scale=1.9, local=0.3),
    Person("sameer", "icici", 70000, 1, [B("Farhan Qureshi", "Rent", "upi", 6, 15000, "room rent"), B("Canva", "Subscriptions", "card", 13, 500), B("Excitel", "Utilities", "billpay", 24, 565)], freelance=True, scale=1.1),
    Person("divya", "sbi", 58000, 29, [B("Cultfit", "Subscriptions", "card", 15, 1499), B("Lakshmi Narayanan", "Rent", "transfer", 5, 13500), B("BWSSB", "Utilities", "billpay", 17, 420, swing=0.2), B("OneCard", "Card Bills", "upi", 20, 9000, swing=0.5)], local=0.55),
]
for _p in HELD_BACK:
    _p.shops = HELD_BACK_SHOPS
ODD_SETS = [("big",), ("double",), ("price",), ("new",), ("surge",), ("big", "price"), ("double", "new"), ()]
AS_OF = [date(2026, 11, 9), date(2026, 11, 27), date(2026, 12, 14), date(2026, 12, 24)]


def statements(people: List[Person], quick: bool = False) -> List[Statement]:
    dates = AS_OF[1::2] if quick else AS_OF
    return [play(p, n, d, odd) for p in people for n, odd in enumerate(ODD_SETS) for d in dates]
