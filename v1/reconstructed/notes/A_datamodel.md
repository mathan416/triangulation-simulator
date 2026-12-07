# Fork A: data model (0x40a767–0x40f160)

Source: `Triang.exe` (MSVC 4.x, MFC 4.0 release DLL, unoptimised). Reconstructed code is in `../Node.h/.cpp` and `../Link.h/.cpp`. MFC vtables here have five base slots: GetRuntimeClass, deleting dtor, Serialize, AssertValid, Dump. User virtuals start at slot 5.

## Class layouts

| Class | Size | vtable | RTC | Fields |
|---|---|---|---|---|
| CNode : CObject | 16 | 0x4109e8 | 0x4130b8 | +4 `CPoint m_pt`, +0xC `int m_nIndex` |
| CVector : CObject | 12 | 0x410a00 | none | +4 `int x`, +8 `int y` |
| CNodeArray : CObject | 28 | 0x410a18 | 0x4130d0 | +4 `int m_nCount`, +8 `CArray<CNode,CNode&> m_Nodes` |
| CLink : CNodeArray | 32 | 0x410a30 | 0x4130e8 | +0x1C `float m_fLength` |
| CConstrainedLink : CLink | 48 | 0x410a48 | 0x413100 | +0x20 `CRect m_rcBounds` |
| CCircle : CObject | 32 | 0x410a60 | none | +4 `CNode m_Center`, +0x18 `double m_dRadius` |
| CArray<CNode,CNode&> | 20 | 0x410a78 | | stock MFC template |
| CArray<CLink,CLink&> | 20 | 0x410a90 | | stock MFC template |

Several CNode members are inline and were emitted in TriangDoc.obj (0x40a767–0x40ad7c): the ctors, `operator=`, Get/SetPoint, Get/SetIndex, Draw, Distance and DistanceSquared.

## Method meanings (key ones)

- `CNode::Distance` (0x40abed) is `sqrt(dx²+dy²)` in float. It's the only `sqrt` in the program. `DistanceSquared` is at 0x40acc0.
- `CNode::Draw` (0x40aa84) draws a "+" with arms of 5 units using a 2-px pen.
- `CNodeArray::Add` (0x40bb14, virtual) sets `node.m_nIndex = m_nCount++` and appends.
- `Find` (0x40b94d) and `CountOccurrences` (0x40bd5f) match nodes by **coordinates**.
- `RemoveDuplicates` (0x40bbdc) is called 6× from the doc.
- `FindNearest(x,y)` (0x40c082) is used by the view to snap clicks to nodes.
- `FindClosestPair` (0x40be6f) is unused.
- `CLink::Add` (0x40c749) accepts at most 2 nodes and caches the length.
- `CLink::Draw` (0x40c877) draws a 1-px line and endpoint markers.
- `CConstrainedLink::Add` (0x40ce8c) also sets a normalised bounding rect. The doc creates these with `new` at 0x409e95 and stores them in a CObList at doc+0xD4.
- `CCircle::Circumcircle` (0x40d36e) and `IsInside` (0x40d5f7) are the Delaunay empty-circle test. They're used by the doc at 0x404915 and 0x404987.
- `CVector::Cross(a,b,c)` (0x40b40c) returns `(b-a)×(c-a)`. It's only used by Circumcircle. The other CVector methods are dead code.

## File format (`Triang1` decodes byte-exactly, 256 bytes)

`Triang1` is a genuine CArchive file written by `CTriangDoc::Serialize` (0x404416). All integers are little-endian.

```
WORD  doc+0xFC              = 2      (doc state/mode, see doc fork)
WORD  doc+0x54              = 1
CNodeArray (doc+0x88):
  WORD  m_nCount            = 4
  WORD  WriteCount(m_Nodes) = 4
  4 × 16 raw bytes: {vptr=0x004109E8, int x, int y, int index}
WORD  number of links (CArray<CLink> at doc+0xC0) = 5
5 × CLink::Serialize: WORD m_nCount(2), WORD count(2), 2 × raw CNode
CObList (doc+0xD4, constrained links) via MFC CObList::Serialize: WORD count = 0
```

The contents are 4 points, (266,-191), (346,-466), (654,-474) and (734,-226), and 5 edges. That's a convex quad split by the diagonal (346,-466)–(734,-226), which is the correct Delaunay diagonal (checked numerically). y is negative, so the view uses a y-up mapping mode. Node indices inside links are 0/1 (renumbered by `Add`), not the master-array indices.

## Verified: the suspected CNode::Serialize bug is real but dormant

0x40db40 and 0x40db90 are inlined `CArchive::operator<<(WORD)` and `operator>>(WORD&)`. They advance `m_lpBufCur` (+0x24) by 2 and check it against `m_lpBufMax` (+0x28). On load, `CNode::Serialize` zero-extends (`and eax,0xffff`), so y=-191 would load as 65345.

**However, CNode::Serialize is never called.** Nodes are written through `CArray<CNode>::Serialize` → default `SerializeElements` (0x40eca0). That path does `ar.Write(p, n*16)` / `ar.Read`, and MFC ordinals #5656 and #4817 match Write and Read. So coordinates are stored as full 32-bit ints, and negatives survive (as Triang1 shows).

## BUGS (verified in asm unless marked)

1. **CCircle::Circumcircle integer overflow** (0x40d480–0x40d51c). `|p|²` and its products with coordinate differences are computed with 32-bit `imul`. I emulated the asm on random triangles in a W×W box. The share of wrong centres was 0% at W≤1300, 4% at W=1600, 26% at W=2000 and 71% at W=3000. Wrong centres give wrong in-circle answers, so Delaunay results become non-Delaunay or erratic once points are spread over ~1500+ logical units. That's likely if the mapping mode is MM_LOMETRIC or similar, where a screen is about 2500–3000 units wide. **Fix:** compute in `double` (or `__int64`), relative to `a`, i.e. use `b-a` and `c-a`, which also shrinks the magnitudes.
2. **Circumcircle collinear case** (0x40d47a `jne 0x40d53e`). If `cross==0`, the centre isn't updated but the radius is still set to `|centre-a|`. The CCircle comes from the default ctor at 0x40482c, so its centre is uninitialised, and the doc then tests other points against a meaningless circle. **Fix:** return a "degenerate" flag and have the caller treat collinear triples as non-triangles.
3. **Circumcentre truncation and strict test** (0x40d4e7/0x40d51a `idiv`, 0x40d654 `test ah,0x41`). The integer centre is off by up to 1 unit per axis, and `IsInside` is strict. For cocircular or near-cocircular points (grids, regular polygons), the answer is effectively arbitrary. An edge-flip Delaunay could then flip back and forth or produce inconsistent results. **Fix:** use the exact determinant in-circle predicate (64-bit int is exact for 16-bit coordinates), and break ties consistently.
4. **RemoveDuplicates deletes the wrong nodes** (0x40bbdc). The inner search starts at j=0, so it removes the node at i itself. `pt` is then re-read from `m_Nodes[i]`, which is now the *next* node, while `count` still refers to the old point. With ≥3 copies that aren't adjacent, unrelated nodes get deleted and duplicates remain: `[A,B,A,A]` becomes `[A,A]`. The inner bound is `j <= GetSize()` (0x40bcbb `jl`), off by one. It's only reached if no match is found, then reads past the array end. **Fix:** for each i, remove every j>i whose point equals node i's point, iterating j downwards.
5. **Indices are not stable identities.** `Add` overwrites `m_nIndex` with the container's counter (0x40bb14). Copies of a node inside a CLink get index 0/1, and `RemoveAt`/`RemoveDuplicates` never decrement `m_nCount` or renumber. Code that relates edges back to points must therefore match by coordinates (`Find`), which breaks with duplicate points. This is a design flaw, not a crash. **Fix:** store vertex indices in edges, or keep `m_nIndex` immutable.
6. **The file format is tied to this exact binary.** Nodes are saved raw, including the vtable pointer 0x004109E8, and loaded raw. This works because the exe always loads at 0x400000. A rebuilt v2 would load files with a stale vptr. Any virtual call on such a node (Serialize, dtor via `delete`) would crash; copies are safe because the copy ctor resets the vptr. **Fix:** give CNode a `SerializeElements` specialisation that calls `<<` on x, y and index as DWORDs.
7. **CLink(CNode a, CNode b) doesn't add its endpoints** (0x40c550). It only computes the length, so `GetAt(0/1)` is out of bounds afterwards. It's latent because its only caller, `CConstrainedLink(a,b)` at 0x40cbf7, is never used.
8. **CConstrainedLink::Add when already full** (0x40ce8c). If called with 2 nodes already present, the new node is dropped but `m_fLength` is recomputed as `|n - node0|`, which is wrong. That's latent unless the doc calls Add three times; I didn't check doc callers.
9. **CConstrainedLink::Serialize WORD truncation** (0x40d8b5–0x40d913). The rect is loaded zero-extended, so negative y comes back as 65536+y. It's harmless today because `m_rcBounds` is never read (`GetTopLeft`/`GetBottomRight` have no callers). `operator=` (0x40d064) also doesn't copy the rect.
10. **FindClosestPair** (0x40be6f, unused): the sentinel 32768.0 is compared against *squared* distances, so it finds nothing if the closest pair is >181 apart. It also returns a `new[]` buffer.
11. **FindNearest on an empty array** (0x40c082) returns an uninitialised CPoint. *Speculative impact:* it depends on whether the view guards it (callers at 0x40242d and 0x4030ad, view fork).
12. **Minor:** `CNodeArray::Draw` ignores its colour, because every node draws with its own black pen. `CVector(a,b)` gives `a-b` while `CVector::Set(a,b)` gives `b-a`. That's an inconsistency, but both are unused.
