"""Detect Roman Urdu Ask queries and keep English queries unchanged."""
from __future__ import annotations

import re

# Function words from the translator's own language check, plus shop Roman tokens
# that are not English catalog words. shaadi / mehndi stay off this list so
# English queries such as "footwear for a shaadi" are not rewritten.
ROMAN_MARKERS = frozenset("""
    hai hain hy hae ha ho hoon hon hun tha thi thay
    ka ki ke ko se mein aur wo woh yeh ye yh kya kyun kyunki
    nahi nahin nai naheen tum aap
    mera meri mere tera teri uska uski unka unki apna apni apne
    raha rahi rahe rahay kiya karna karta karti kartay karte
    bohat bahut boht bhi sirf magar lekin phir abhi kabhi
    wahan yahan idhar udhar jata jati jatay hota hoti hotay
    hoga hogi honge chahiye zaroor bilkul acha achi achay
    liye lye sasti sasta sastay joote joota jootay kapray kapre kapda kapron
    dulhan dulha daftar garmi garmiyon sardi sardiyon tohfa tofa
    halka halkay halki halkay mardon aurton
""".split())


def tokenize(text: str) -> list[str]:
    return [t for t in re.split(r"[^a-z0-9]+", str(text).lower()) if t]


def looks_roman_urdu(query: str) -> bool:
    return bool(set(tokenize(query)) & ROMAN_MARKERS)


def understand_query(query: str) -> tuple[str, dict]:
    raw = str(query or "").strip()
    meta = {"roman_urdu": False, "translated_query": None, "search_query": raw}
    if not raw or not looks_roman_urdu(raw):
        return raw, meta
    try:
        from .infer import translate_roman_urdu

        translated = translate_roman_urdu(raw)
    except Exception as exc:
        meta["translate_error"] = str(exc)
        return raw, meta
    translated = str(translated or "").strip()
    meta["roman_urdu"] = True
    meta["translated_query"] = translated or None
    if translated and translated.lower() != raw.lower():
        # Keep the original tokens so leftover catalog words still match,
        # and add the English translation for meaning search.
        meta["search_query"] = f"{raw} {translated}"
        return meta["search_query"], meta
    return raw, meta
