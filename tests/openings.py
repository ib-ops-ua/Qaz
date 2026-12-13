"""Enumerate distinct first placements, excluding rotations that cover the same cells.
A legal first placement is viable iff all remaining items fit without moving it.
Run after tools/check.sh. No human behavior is inferred from these counts.
"""
import json,csv,collections,functools
levels=json.load(open('build/levels.json'))
shapes={}
out=[]
for l in levels:
    key=tuple(sorted((z,min(w,h),max(w,h)) for w,h,z,_ in l['items']))
    tables=[set(row)-{0} for row in l['tables']]
    @functools.lru_cache(None)
    def possible(used,left):
        if not left: return used==65535
        gap=(~used)&(used+1)
        return any(possible(used|m,left^(1<<i)) for i in range(6) if left>>i&1
                   for m in tables[i] if m&gap and not m&used)
    viable=sum(possible(m,63^(1<<i)) for i in range(6) for m in tables[i])
    out.append(dict(stage=l['stage'],family=shapes.setdefault(key,l['stage']),
                    legal=sum(map(len,tables)),viable=viable,off_script=viable-6,
                    nodes=l['nodes']))
with open('build/audit/openings.csv','w') as f:
    writer=csv.DictWriter(f,fieldnames=out[0]);writer.writeheader();writer.writerows(out)
for group in [out[:1],out[:10],out[:30],out[2:],out]:
    print(len(group),len(set(r['family'] for r in group)),
          {k:sum(r[k] for r in group) for k in ['legal','viable','off_script']},
          'range', min(r['nodes'] for r in group), max(r['nodes'] for r in group))
print('last new shape',max(shapes.values()), 'first 15', [r['family'] for r in out[:15]])
