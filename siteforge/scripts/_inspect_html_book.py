# -*- coding: utf-8 -*-
from pathlib import Path
import re

p = Path(r"C:\Users\user\Downloads\ספר סייטפורג׳ · קורס 1.html")
t = p.read_text(encoding="utf-8")
print("size", len(t))
ids = re.findall(r'id="(st\d+[a-z]?)"', t)
print("id count", len(ids), "unique", len(set(ids)))
print(ids[:25])
print("...", ids[-15:])
m = re.search(r'id="st1"', t)
print("st1 at", m.start() if m else None)
if m:
    print(t[m.start() - 120 : m.start() + 280])
for pat in [
    r'<section[^>]*id="st1"',
    r'<article[^>]*id="st1"',
    r'<div[^>]*id="st1"',
    r'<h2[^>]*id="st1"',
    r'<h3[^>]*id="st1"',
]:
    print(pat, bool(re.search(pat, t)))
# tag that opens st1
mm = re.search(r"<([a-z0-9]+)([^>]*)\bid=\"st1\"([^>]*)>", t, re.I)
print("open tag", mm.group(0)[:200] if mm else None)
