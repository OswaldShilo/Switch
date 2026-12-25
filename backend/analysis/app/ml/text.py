"""Pulling the payee out of a bank's narration text.

Bank imports carry no merchant name, only text such as
"WDL TFR   UPI/DR/400000000001/Bharti A/YESB/airtelpred/". The word list matches NOISE in
backend/core/src/safeToSpend/payee.ts, so both services see the same payee.
"""
import re
from typing import List, Optional

NOISE = set(
    (
        "UPI DR CR WDL DEP TFR NEFT IMPS RTGS MMT INB BIL ONL ACH ACHDR ACHD NACH ECS DEBIT CREDIT POS PURCH PURCHASE OTHPG "
        "ATM CASH NWD NFS BBPS BILLPAY BILLDESK FUNDS TRANSFER NETBANK NETBANKING MUM VSI VIN THE FOR FROM AND "
        "PAY PAYMENT PAID BILL ORDER LTD PVT LIMITED PRIVATE INDIA ONLINE AUTOPAY MANDATE "
        "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC JANUARY FEBRUARY MARCH APRIL JUNE JULY AUGUST SEPTEMBER OCTOBER "
        "NOVEMBER DECEMBER YESB SBIN HDFC ICIC ICICI UTIB AXIS KKBK BARB PUNB CNRB UBIN IDFB INDB FDRL IDIB BKID "
        "YBL IBL AXL OKSBI OKHDFC OKHDFCBANK OKICICI OKAXIS PAYTM"
    ).split()
)


def words(narration: str, merchant: Optional[str] = None) -> List[str]:
    """Every word in upper case, with references and account numbers dropped."""
    text = f"{merchant or ''} {narration}".upper()
    kept = ("" if re.search(r"\d{4,}", w) else re.sub(r"(?<=[A-Z])\d+$", "", w) for w in re.split(r"[^A-Z0-9]+", text))
    return [w for w in kept if w]


def payee_words(narration: str, merchant: Optional[str] = None) -> List[str]:
    """The words that name the payee, in the order the bank printed them."""
    named = (w for w in words(narration, merchant) if len(w) >= 3 and w not in NOISE and not re.fullmatch(r"X+|\d+|ICI|OK(SBI|HDFC|ICIC|AXIS|UTIB|KKBK)\w*", w))
    return list(dict.fromkeys(named))


def payee_key(narration: str, merchant: Optional[str] = None) -> str:
    """The same string for every payment to one payee."""
    return " ".join(sorted(payee_words(narration, merchant)))


def payee_name(narration: str, merchant: Optional[str] = None) -> str:
    """How to write the payee in a sentence."""
    found: List[str] = []
    for w in payee_words(narration, merchant):
        # The UPI handle usually repeats the name: "CRED CLUB credclub", "MAHESH maheshk".
        if not any(len(v) >= 4 and w.startswith(v) for v in found):
            found.append(w)
    return " ".join(w if len(w) <= 3 and not re.search(r"[AEOU]", w) else w.capitalize() for w in found[:3]) or "an unnamed payee"
