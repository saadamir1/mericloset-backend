"""Demo implicit-feedback log for the 24-item catalog.

These are taste-cluster views, not a public click log. Titles must match catalog.json.
"""
from __future__ import annotations

CLUSTERS = {
    "lawn": [
        "Sage embroidered lawn kurta",
        "Ivory chikankari lawn suit",
        "Printed lawn 3-piece teal",
        "Mint lawn dupatta set",
        "Sky blue cambric suit",
        "Black lawn with white border",
    ],
    "festive": [
        "Maroon festive angrakha",
        "Emerald mehndi lehenga kurti",
        "Gold tissue festive kurta",
        "Crimson velvet shawl",
        "Pearl drop earrings",
        "Gold khussa pair",
    ],
    "office": [
        "Navy office cotton kurta",
        "Beige linen kurta",
        "Tan leather loafers",
        "Charcoal waistcoat",
        "White oversized shirt",
    ],
    "western": [
        "Everyday black tee",
        "Ink blue denim jacket",
        "Olive cargo trousers",
        "Woven tote bag",
        "Tan leather loafers",
        "White oversized shirt",
    ],
    "winter": [
        "Chocolate khaddar kurta",
        "Mustard block-print kurta",
        "Navy office cotton kurta",
        "Charcoal waistcoat",
        "Beige linen kurta",
    ],
}

# Keep the original named demo shoppers, then extra cluster users for CF density.
NAMED = {
    "nia": CLUSTERS["lawn"][:5],
    "sara": CLUSTERS["festive"],
    "omar": CLUSTERS["office"],
    "hana": CLUSTERS["lawn"][:4],
    "zain": CLUSTERS["western"][:5],
    "maha": CLUSTERS["festive"][:4],
    "bilal": CLUSTERS["winter"][:4],
    "iqra": ["Printed lawn 3-piece teal", "Sky blue cambric suit", "Sage embroidered lawn kurta", "Blush formal straight pants"],
    "danish": CLUSTERS["western"][:4],
    "laiba": ["Emerald mehndi lehenga kurti", "Gold khussa pair", "Pearl drop earrings", "Gold tissue festive kurta"],
}


def demo_users() -> dict[str, list[str]]:
    users = dict(NAMED)
    for cluster, titles in CLUSTERS.items():
        for i in range(1, 5):
            name = f"{cluster}{i}"
            # Rotate the list so held-out last items are not identical.
            rot = titles[i:] + titles[:i]
            users[name] = rot[: max(4, len(titles) - 1)]
    return users


def interactions_from_users(products: list[dict], users: dict[str, list[str]] | None = None) -> list[dict]:
    by_title = {p["title"]: p for p in products}
    rows = []
    for user, titles in (users or demo_users()).items():
        for i, title in enumerate(titles):
            product = by_title[title]
            rows.append({
                "user": user,
                "id": str(product.get("id") or product.get("_id")),
                "title": title,
                "weight": 3 if i == 0 else 1,
            })
    return rows
