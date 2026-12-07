"""Write a points-only document in the final 1998 format (3 header words, see v3/src/io/v1-format.ts)."""
import random, struct, sys, json
n, seed, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
rng = random.Random(seed); pts = set()
while len(pts) < n: pts.add((rng.randint(40, 760), -rng.randint(40, 860)))
pts = sorted(pts, key=lambda p: rng.random())
b = struct.pack('<HHH', 0, 1, 1)                    # algorithm (none yet), pen width, mode = triangulate
b += struct.pack('<HH', 0, n)                       # CNodeArray: array ID, count
for i, (x, y) in enumerate(pts): b += struct.pack('<Iiii', 0, x, y, i)   # raw CNode {vptr, x, y, index}
b += struct.pack('<H', 0)                           # no edges
b += struct.pack('<H', 0)                           # no constrained edges (CObList count)
open(out, 'wb').write(b); json.dump([{'x': x, 'y': y} for x, y in pts], open(out + '.json', 'w'))
