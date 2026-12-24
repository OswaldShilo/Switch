"""Writes made-up bank narrations, for training the category model and for the evals.

The layouts mirror tests/safe-to-spend/mock/narration.ts. Only the sbi one follows a real sample.
"""
import random
import re

STYLES = ("sbi", "hdfc", "icici", "axis", "kotak")
BANKS = ("YESB", "SBIN", "HDFC", "ICIC", "UTIB", "KKBK")


def narrate(style: str, name: str, channel: str, rng: random.Random, note: str = "Payment", direction: str = "debit") -> str:
    def digits(n: int) -> str:
        return "".join(str(rng.randrange(10)) for _ in range(n))

    # One payee keeps one bank and handle; only the references change.
    bank = BANKS[sum(map(ord, name)) % len(BANKS)]
    full = name.upper()
    vpa = re.sub(r"[^a-z]", "", name.lower())
    out = direction == "debit"
    ref, short = digits(12), digits(8)

    if style == "sbi":
        side = "WDL" if out else "DEP"
        return {
            "upi": f"{side} TFR   UPI/{'DR' if out else 'CR'}/{ref}/{name[:8]}/{bank}/{vpa[:10]}/",
            "mandate": f"DEBIT ACHDr {bank}{short} {full[:16]}",
            "transfer": f"{side} TFR   NEFT*{bank}000{digits(4)}*{bank}N{short}*{full[:14]}",
            "card": f"POS PURCH OTHPG {ref} {full[:18]}",
            "billpay": f"WDL TFR   INB {full[:16]} {short}",
            "cash": f"ATM WDL ATM CASH {digits(5)} {full[:14]}",
        }[channel]
    if style == "hdfc":
        handle = "ybl" if bank == "YESB" else "ok" + bank.lower()
        return {
            "upi": f"UPI-{full}-{vpa}@{handle}-{bank}0{digits(6)}-{ref}-{note.upper()}",
            "mandate": f"ACH D- {full}-{short}",
            "transfer": f"NEFT {'DR' if out else 'CR'}-{bank}0{digits(6)}-{full}-NETBANK, MUM-{bank}N{ref}",
            "card": f"ME DC SI 4160XXXXXX1234 {full}",
            "billpay": f"IB BILLPAY DR-{full}-{digits(6)}",
            "cash": f"NWD-4160XXXXXX1234-{digits(8)}-{full}",
        }[channel]
    if style == "icici":
        return {
            "upi": f"UPI/{ref}/{note}/{vpa}@{bank.lower()}/{bank}/ICI{short}",
            "mandate": f"ACH/{full}/ICIC{short}/{digits(10)}",
            "transfer": f"{'MMT/IMPS' if out else 'NEFT'}/{ref}/{full}/{bank}",
            "card": f"VSI/{full}/{ref}/",
            "billpay": f"BIL/ONL/{short}/{full}/",
            "cash": f"ATM/CASH WDL/{digits(6)}/{full}",
        }[channel]
    if style == "axis":
        return {
            "upi": f"UPI/P2M/{ref}/{full[:20]}/{note}/{bank}",
            "mandate": f"NACH-DR-{full}-UTIB{short}",
            "transfer": f"{'IB FUNDS TRANSFER TO' if out else 'NEFT/' + bank + ref}/{full}",
            "card": f"ECOM PUR/{full}/+{digits(10)}/{digits(6)}",
            "billpay": f"BBPS/{short}/{full}",
            "cash": f"ATM-CASH/{full}/{digits(6)}",
        }[channel]
    return {
        "upi": f"UPI/{full}/{ref}/{note}",
        "mandate": f"NACH_{full.replace(' ', '_')}_{short}",
        "transfer": f"{'Sent' if out else 'Recd'} NEFT {full} {bank}{ref}",
        "card": f"PCI/{digits(4)}/{full}/{short}",
        "billpay": f"OS {full} {ref}",
        "cash": f"ATW/{digits(4)}/{full}",
    }[channel]
