"""A small text model for payees the rules don't know.

It learns from made-up narrations: real shop names, local shops built from the words such shops use
("Balaji Medicals"), and people's names. It is trained when the service starts, which takes a few
seconds, so there is no saved model file to go stale.
"""
import json
import random
from functools import lru_cache
from pathlib import Path
from typing import List, NamedTuple, Optional, Sequence, Tuple

from app.ml.narrations import STYLES, narrate
from app.ml.rules import Shop, load_shops
from app.ml.text import payee_words

# Below this the guess is more often wrong than useful, so the payment stays in Other and the
# person is asked. Chosen on the tuning people in evals/.
SURE_ENOUGH = 0.5

LOCAL = {
    "Eating Out": "RESTAURANT,HOTEL,HOTEL,TIFFINS,TIFFIN CENTRE,DHABA,BAKERY,CAFE,SWEETS,BIRYANI HOUSE,BIRIYANI,MESS,TEA STALL,TEA POINT,CHAI,COFFEE,COFFEE HOUSE,JUICE CENTRE,FOODS,FAMILY RESTAURANT,DARSHINI,BHAVAN,BHAVAN VEG,ICE CREAM,KITCHEN,CANTEEN,SNACKS,PIZZA,ROLLS,CATERERS,UPAHAR,UPAHARA GRUHA,SAGAR,OOTA,KABAB CENTRE,GRILL,MOMOS,IDLI,DOSA CORNER,LASSI,CHAAT,PANI PURI,PARATHA,RASOI,SHAWARMA,BURGER,THALI,FAST FOOD,FOOD COURT,EATERY,BAR AND RESTAURANT",
    "Groceries": "STORES,KIRANA,KIRANI,KIRANA STORES,SUPERMARKET,HYPERMARKET,PROVISION STORE,PROVISIONS,VEGETABLES,VEGETABLE SHOP,FRUITS,DAIRY,MILK PARLOUR,MILK BOOTH,GENERAL STORE,TRADERS,CHICKEN CENTRE,MUTTON STALL,RICE MERCHANT,MART,FRESH,FRESH MART,DEPARTMENTAL STORE,FISH STALL,EGG CENTRE,EGGS,CONDIMENTS,ORGANIC,ORGANICS,SABJI MANDI,BAZAAR,DAILY NEEDS,SPICES,OIL MILL,COCONUT,ATTA CHAKKI,GROCERS",
    "Health": "MEDICALS,MEDICAL STORE,MEDICOS,PHARMACY,PHARMA,CLINIC,HOSPITAL,HOSPITALS,DENTAL CARE,DENTISTRY,DIAGNOSTICS,CHEMIST,CHEMISTS AND DRUGGISTS,LAB,LABS,SCAN CENTRE,EYE CARE,EYE HOSPITAL,AYURVEDA,DRUG HOUSE,DRUGS,NURSING HOME,PHYSIOTHERAPY,HEALTH CARE,SKIN CLINIC,HOMEOPATHY,WELLNESS",
    "Shopping": "TEXTILES,SILKS,SILK HOUSE,FASHIONS,FASHION,ELECTRONICS,MOBILES,MOBILE STORE,FOOTWEAR,SHOES,SHOE MART,FURNITURE,FURNITURES,JEWELLERS,GOLD,STATIONERY,HARDWARE,GARMENTS,SAREES,BOOK HOUSE,BOOKS,BOUTIQUE,GIFTS,OPTICALS,TAILORS,COLLECTIONS,TOYS,COMPUTERS,MENS WEAR,LADIES WEAR,KIDS WEAR,READYMADES,HOME DECOR,HOME APPLIANCES,STEEL,STEEL HOUSE,VESSELS,SHOWROOM,WATCH HOUSE,FANCY STORE,SPORTS",
    "Transport": "PETROLEUM,PETROL PUMP,PETROL BUNK,FUELS,FUEL STATION,FILLING STATION,SERVICE STATION,AUTO,AUTO WORKS,CABS,TAXI,PARKING,MOTORS,GARAGE,TYRES,TYRE WORKS,TOLL PLAZA,AUTOMOBILES,METRO RAIL,METRO CARD,BUS,BUS PASS,RTC BUS,BIKE RENTALS,BIKE SERVICE,TWO WHEELER WORKS,CAR WASH,CAR CARE,EV CHARGING",
    "Travel": "TOURS,HOLIDAYS,LODGE,RESORT,RESIDENCY,TRAVELS,HOMESTAY,GUEST HOUSE,TOURS AND TRAVELS,INN,AIRLINES,HOTELS AND RESORTS,SUITES",
    "Education": "SCHOOL,COLLEGE,ACADEMY,TUITIONS,INSTITUTE,COACHING CENTRE,UNIVERSITY,CLASSES,VIDYALAYA,VIDYA MANDIR,NIKETAN,PLAY SCHOOL,PUBLIC SCHOOL,LEARNING CENTRE,EDUCATION TRUST,MUSIC CLASSES",
    "Entertainment": "CINEMAS,THEATRE,TALKIES,MULTIPLEX,TURF,GAMING ZONE,GAMES,BOWLING,MOVIES,EVENTS,AMUSEMENT PARK,FUN WORLD,SPORTS ARENA,PLAY ZONE",
    "Utilities": "ELECTRICITY BOARD,POWER,GAS AGENCY,GAS SERVICE,BROADBAND,CABLE NETWORK,WATER SUPPLY,APARTMENT MAINTENANCE,HOUSING SOCIETY,FIBERNET,TELECOM,OWNERS ASSOCIATION,RECHARGE,INTERNET",
    "Loans": "FINANCE,FINCORP,CAPITAL,LEASING,HOUSING FINANCE,MICROFINANCE,FINSERV,CREDIT COOPERATIVE,GOLD LOANS",
    "Investments": "MUTUAL FUND,SECURITIES,CHITS,BROKING,INVESTMENTS,WEALTH,CHIT FUNDS,INDEX FUND",
    "Insurance": "INSURANCE,ASSURANCE,LIFE INSURANCE,GENERAL INSURANCE",
    "Rent": "PROPERTIES,ESTATES,PG,LADIES HOSTEL,MENS HOSTEL,MENS PG,REALTY,RENTALS,BUILDERS,CO LIVING",
    "Subscriptions": "FITNESS,GYM,FITNESS STUDIO,YOGA STUDIO,NEWS DIGITAL,PREMIUM MEMBERSHIP",
}
PREFIXES = "SRI,SHREE,SHRI,NEW,ROYAL,CITY,A1,GOLDEN,STAR,MODERN,NATIONAL,SUPER,GREEN,SAI,OM,JAI,CLASSIC,METRO,GRAND,BEST,FRIENDS,PEOPLES,VILLAGE,URBAN,ANNAPURNA,VENKATESWARA,BALAJI,LAKSHMI,GANESH,DURGA,KRISHNA,AMMA,MAHALAXMI,NANDI,KAVERI,GANGA".split(",")
# How each kind of payee tends to be paid.
CHANNELS = {
    "Loans": ("mandate", "mandate", "upi"),
    "Investments": ("mandate", "upi"),
    "Insurance": ("mandate", "billpay", "card"),
    "Utilities": ("billpay", "upi"),
    "Subscriptions": ("card", "mandate", "upi"),
    "Card Bills": ("upi", "billpay"),
    "Rent": ("upi", "transfer"),
    "Transfers": ("upi", "upi", "transfer"),
    "Education": ("billpay", "upi", "transfer"),
}
NOTES = {
    "Eating Out": ("Payment", "lunch", "dinner"),
    "Groceries": ("Payment", "groceries"),
    "Transfers": ("Payment", "UPI", "thanks", "sent", "split"),
}


class Example(NamedTuple):
    narration: str
    category: str


def training_examples(shops: Optional[Sequence[Shop]] = None, styles: Sequence[str] = STYLES, seed: int = 7) -> List[Example]:
    rng = random.Random(seed)
    names = json.loads(Path(__file__).with_name("names.json").read_text(encoding="utf-8"))
    payees: List[Tuple[str, str]] = [(s.name, s.category) for s in (load_shops() if shops is None else shops)]
    for category, kinds in LOCAL.items():
        for kind in kinds.split(","):
            for _ in range(8):
                first = rng.choice(PREFIXES) if rng.random() < 0.6 else rng.choice(names["first"] + names["last"]).upper()
                payees.append((f"{first} {kind}", category))
    for _ in range(700):
        first, last = rng.choice(names["first"]), rng.choice(names["last"])
        payees.append((rng.choice((f"{first} {last}", f"{first} {last[0]}", f"{last} {first}", first)), "Transfers"))

    out = []
    for name, category in payees:
        for _ in range(3):
            channel = rng.choice(CHANNELS.get(category, ("upi", "upi", "card")))
            note = rng.choice(NOTES.get(category, ("Payment",)))
            out.append(Example(narrate(rng.choice(styles), name, channel, rng, note), category))
    return out


def features(narration: str, merchant: Optional[str] = None) -> str:
    return " ".join(payee_words(narration, merchant))


def new_pipeline():
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import SGDClassifier
    from sklearn.pipeline import make_pipeline

    # Pieces of words, because banks cut payees short ("Barbeque" for Barbeque Nation).
    return make_pipeline(
        TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True, min_df=2),
        SGDClassifier(loss="log_loss", alpha=3e-5, class_weight="balanced", random_state=0),
    )


class CategoryModel:
    def __init__(self, examples: Sequence[Example]):
        self._pipeline = new_pipeline()
        self._pipeline.fit([features(e.narration) for e in examples], [e.category for e in examples])

    def predict(self, texts: Sequence[str]) -> List[Tuple[str, float]]:
        """A category and how sure the model is, 0 to 1, for each `features` string."""
        if not texts:
            return []
        chances = self._pipeline.predict_proba(texts)
        best = chances.argmax(axis=1)
        return [(str(self._pipeline.classes_[b]), float(row[b])) for row, b in zip(chances, best)]


@lru_cache(maxsize=1)
def category_model() -> CategoryModel:
    return CategoryModel(training_examples())
