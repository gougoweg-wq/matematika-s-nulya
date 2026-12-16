"""Привязки пунктов программ к новым темам ядра v2 (16.12.2026)."""
import csv
from pathlib import Path
ADD={("de","M10 4/1"):"grafiki-mnogochlenov",("de","M10 4/2"):"grafiki-mnogochlenov",
     ("uk","AL-B7"):"grafiki-mnogochlenov",("us","A-APR.3"):"grafiki-mnogochlenov",
     ("lv","OL 4.4.1"):"fsu-kuby"}
for sys_ in {k[0] for k in ADD}:
    p=Path(f"crosswalk/{sys_}.csv"); rows=list(csv.DictReader(p.open()))
    n=0
    for r in rows:
        s=ADD.get((sys_,r["code"]))
        if s and s not in r["core_slugs"].split(";"):
            r["core_slugs"]=";".join([x for x in r["core_slugs"].split(";") if x]+[s]); n+=1
    with p.open("w",newline="") as f:
        w=csv.DictWriter(f,fieldnames=rows[0].keys()); w.writeheader(); w.writerows(rows)
    print(sys_,n)
