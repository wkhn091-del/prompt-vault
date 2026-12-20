# -*- coding: utf-8 -*-
from pathlib import Path
import re

src = Path(r"C:\Users\user\Downloads\ספר סייטפורג׳ · קורס 1.html").read_text(
    encoding="utf-8"
)
print("mcq divs", len(re.findall(r'class="mcq"', src)))
print("data-quiz", re.findall(r'data-quiz="([^"]+)"', src)[:10], "...")
# scripts
scripts = re.findall(r"<script[^>]*>([\s\S]*?)</script>", src, re.I)
print("script blocks", len(scripts), "sizes", [len(s) for s in scripts])
for i, s in enumerate(scripts):
    if "mcq" in s.lower() or "quiz" in s.lower() or "QUIZ" in s:
        print("--- script", i, "len", len(s), "---")
        print(s[:1500])
        print("...")
        print(s[-800:])
