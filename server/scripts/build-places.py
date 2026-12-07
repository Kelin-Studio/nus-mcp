#!/usr/bin/env python3
"""Turn the NUS Maps app data files (canteens, printers, sports facilities) into server/src/data/places.json.

Usage: build-places.py <path to nus-nextbus-redesign-fe/src/data> <output json>
"""
import json, re, sys

def literal_to_json(src: str):
    """Convert a TypeScript array literal (single quotes, bare keys, trailing commas) to Python data."""
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        if c in "'\"":
            q, j, buf = c, i + 1, []
            while src[j] != q:
                if src[j] == "\\":
                    buf.append(src[j + 1]); j += 2
                else:
                    buf.append(src[j]); j += 1
            out.append(json.dumps("".join(buf)))
            i = j + 1
        elif c == "/" and src[i:i + 2] == "//":
            while i < n and src[i] != "\n": i += 1
        elif c.isalpha() or c == "_":
            j = i
            while j < n and (src[j].isalnum() or src[j] == "_"): j += 1
            word = src[i:j]
            k = j
            while k < n and src[k] == " ": k += 1
            out.append(json.dumps(word) if k < n and src[k] == ":" else word)
            i = j
        else:
            out.append(c); i += 1
    text = "".join(out)
    text = re.sub(r",(\s*[\]}])", r"\1", text)
    return json.loads(text)

def load(path, const):
    src = open(path, encoding="utf-8").read()
    src = re.sub(r"^\s*imageSource:.*$", "", src, flags=re.M)
    m = re.search(r"export const " + const + r"[^=]*=\s*", src)
    start = src.index("[", m.end())
    depth, j = 0, start
    while True:
        if src[j] == "[": depth += 1
        elif src[j] == "]":
            depth -= 1
            if depth == 0: break
        j += 1
    return literal_to_json(src[start:j + 1])

def hours_text(h):
    parts = []
    for r in h:
        parts.append(f"{r['days']} closed" if r.get("closed") else f"{r['days']} {r['open']}-{r['close']}")
    return ", ".join(parts)

d = sys.argv[1]
places = []
for c in load(f"{d}/canteens.ts", "CANTEENS"):
    hrs = hours_text(c["hours"]["term"])
    if c["hours"].get("vacation"):
        hrs += "; vacation " + hours_text(c["hours"]["vacation"])
    extra = []
    if c.get("seatingCapacity"): extra.append(f"seats {c['seatingCapacity']}")
    if c.get("stallsCount"): extra.append(f"{c['stallsCount']} stalls")
    extra.append("halal stalls" if c["dietary"]["halal"] else "no halal stalls listed")
    if c["dietary"]["vegetarian"]: extra.append("vegetarian options")
    places.append({"id": "canteen-" + c["id"], "name": c["name"], "category": "canteen", "area": c["locationLabel"],
        "lat": c["coords"]["lat"], "lng": c["coords"]["lng"], "hours": hrs, "details": ", ".join(extra)})
for p in load(f"{d}/printer-locations.ts", "NUS_PRINTERS"):
    places.append({"id": "printer-" + p["id"], "name": f"Printer, {p['location']}", "category": "printer", "area": p["building"],
        "lat": p["coordinates"]["lat"], "lng": p["coordinates"]["lng"], "hours": p["hours"], "details": "Student printing station"})
for s in load(f"{d}/sports-facilities.ts", "NUS_SPORTS_FACILITIES"):
    places.append({"id": "sports-" + s["id"], "name": s["name"], "category": "sports-" + s["type"], "area": s.get("address", ""),
        "lat": s["coordinates"]["lat"], "lng": s["coordinates"]["lng"], "hours": s.get("hours", ""), "details": s["type"]})
text = json.dumps(places, indent=1, ensure_ascii=False).replace("\u2013", "-").replace("\u2014", "-")
open(sys.argv[2], "w", encoding="utf-8").write(text)
print(len(places), "places")
