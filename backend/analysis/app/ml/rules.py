"""Categories that can be read straight off the narration: known shops, then telling words."""
import csv
import re
from functools import lru_cache
from pathlib import Path
from typing import Dict, List, NamedTuple, Optional, Tuple

from app.ml.text import words

CATEGORIES = [
    "Food Delivery",
    "Eating Out",
    "Groceries",
    "Transport",
    "Travel",
    "Shopping",
    "Subscriptions",
    "Entertainment",
    "Utilities",
    "Rent",
    "Health",
    "Education",
    "Loans",
    "Card Bills",
    "Insurance",
    "Investments",
    "Income",
    "Cash Withdrawal",
    "Transfers",
    "Other",
]


class Shop(NamedTuple):
    name: str
    category: str
    # Names that are also everyday words ("More", "Metro") teach the model but never match alone.
    match: bool


@lru_cache(maxsize=1)
def load_shops() -> Tuple[Shop, ...]:
    with open(Path(__file__).with_name("shops.csv"), encoding="utf-8", newline="") as f:
        return tuple(Shop(r["name"], r["category"], r["match"] == "yes") for r in csv.DictReader(f))


# Checked first, because they say what a payment is for whoever it goes to.
PURPOSE = [
    ("Card Bills", r"CREDIT ?CARD|\bCC (BILL|PAY)|\bCARDS? AUTOPAY\b"),
    ("Rent", r"\bRENT\b|\bLANDLORD\b"),
    ("Insurance", r"\bINSURANCE\b|\bASSURANCE\b|\bPREMIUM\b"),
    ("Loans", r"\bEMI\b|\bLOAN\b"),
    ("Investments", r"\bSIP\b|\bMUTUAL FUNDS?\b|\bCHITS?\b"),
]
# Checked after the known shops. "Hotel" is left out on purpose: it can be a room or a restaurant.
KIND = [
    ("Loans", r"\bFINANCE\b|\bFINCORP\b|\bFINSERV\b"),
    ("Health", r"\bMEDICALS?\b|\bPHARMA(CY)?\b|\bCHEMISTS?\b|\bHOSPITALS?\b|\bCLINIC\b|\bDENTAL\b|\bDIAGNOSTICS?\b"),
    ("Education", r"\bSCHOOL\b|\bCOLLEGE\b|\bUNIVERSITY\b|\bTUITIONS?\b|\bVIDYALAYA\b"),
    ("Utilities", r"\bELECTRIC(ITY)?\b|\bBROADBAND\b|\bFIBERNET\b|\bRECHARGE\b|\bPREPAID\b|\bPOSTPAID\b|\bGAS AGENCY\b|\bMAINTENANCE\b|\bJAL BOARD\b"),
    ("Transport", r"\bPETROL(EUM)?\b|\bFUELS?\b|\bFILLING STATION\b|\bPARKING\b|\bTOLL\b"),
    ("Groceries", r"\bGROCER(Y|IES)\b|\bKIRANA\b|\bSUPER ?MARKET\b|\bPROVISIONS?\b|\bVEGETABLES?\b|\bFRUITS?\b"),
    ("Eating Out", r"\bRESTAURANT\b|\bCAFE\b|\bBAKERY\b|\bTIFFINS?\b|\bDHABA\b|\bBIRYANI\b|\bCHAI\b|\bSWEETS\b"),
    ("Entertainment", r"\bCINEMAS?\b|\bMULTIPLEX\b"),
    ("Subscriptions", r"\bGYM\b|\bSUBSCRIPTION\b|\bMEMBERSHIP\b"),
    ("Transfers", r"\bSELF ACCOUNT\b|\bP2P TRANSFER\b|\bUPI TRANSFER\b"),
]
CASH = re.compile(r"\bATM\b|\bATW\b|\bNWD\b|\bCASH (WDL|WITHDRAWAL)\b")
INCOME = re.compile(r"\bSALARY\b|\bINTEREST\b|\bDIVIDEND\b|\bPAYROLL\b|\bPENSION\b")


class Rules:
    """`shops` can be narrowed, which is how the evals see what happens with shops it doesn't know."""

    def __init__(self, shops: Optional[List[Shop]] = None):
        known: Dict[str, str] = {}
        for shop in load_shops() if shops is None else shops:
            if not shop.match:
                continue
            known[shop.name.upper()] = shop.category
            # UPI handles run the name together: "barbequenation@ybl".
            if len(shop.name.replace(" ", "")) >= 6:
                known[shop.name.upper().replace(" ", "")] = shop.category
        self._known = known
        self._longest = max((n.count(" ") + 1 for n in known), default=0)
        self._purpose = [(c, re.compile(p)) for c, p in PURPOSE]
        self._kind = [(c, re.compile(p)) for c, p in KIND]

    def match(self, narration: str, merchant: Optional[str] = None, direction: str = "debit") -> Optional[str]:
        ws = words(narration, merchant)
        text = " ".join(ws)
        if CASH.search(text):
            return "Cash Withdrawal" if direction == "debit" else "Transfers"
        if direction == "credit":
            return "Income" if INCOME.search(text) else None
        for category, pattern in self._purpose:
            if pattern.search(text):
                return category
        # The longest name wins, so "Amazon Prime" isn't filed as Amazon.
        for size in range(self._longest, 0, -1):
            for i in range(len(ws) - size + 1):
                found = self._known.get(" ".join(ws[i : i + size]))
                if found:
                    return found
        return next((c for c, p in self._kind if p.search(text)), None)
