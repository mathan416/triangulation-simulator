// TriangDoc_part1.cpp
// Reconstructed (decompiled) from Triang.exe (1998, MSVC 4.x, MFC 4.0, unoptimised build).
// Scope: CTriangDoc code at 0x404300 - 0x407527.
// Behaviour is reproduced faithfully, INCLUDING BUGS (marked "BUG:"). Names are inferred.
// Helpers outside this range are declared with the address they were found at.
//
// ----------------------------------------------------------------------------------------------
// Data model as used by this code
// ----------------------------------------------------------------------------------------------
//  CNode  (16 bytes, vtbl 0x4109e8)       : CObject { int m_x @+4; int m_y @+8; int m_nIndex @+0xC; }
//  CNodeArray (28 bytes, vtbl 0x410a18)   : CObject { int m_nCount @+4; CArray<CNode,CNode&> m_arr @+8; }
//        Add(CNode n)        @0x40bb14 : n.m_nIndex = m_nCount; m_arr.Add(n); m_nCount++;   <-- renumbers index!
//        GetSize()           @0x40b92c : m_arr.GetSize()
//        GetAt(i) (by value) @0x40b818 : no bounds check in release
//        SetAt(i,n)          @0x40b88d
//        RemoveAll()         @0x40bae9
//        RemoveDuplicates()  @0x40bbdc : keeps last occurrence of each coordinate
//  CLink  (32 bytes, vtbl via 0x40c464)   : CNodeArray { float m_fLength @+0x1C; }
//        AddNode(CNode)      @0x40c749 (also vtbl slot +0x14): adds while <2 nodes; on 2nd computes length
//  CCircle (32 bytes, vtbl 0x410a60, no RTTI) { CNode m_centre @+4; double m_dRadius @+0x18; }
//        SetFrom3(a,b,c)     @0x40d36e
//        Contains(p)         @0x40d5f7 : |p-centre|^2 < r*r  (strict)
//  Geometry helpers (fork C range): Distance @0x40abed (float, sqrt), DistSq @0x40acc0 (float),
//        Area2(a,b,c) @0x40b40c = (b-a)x(c-a) (int), Left(a,b,c) @0x408e99 = Area2>0,
//        LeftOn @0x408fae, SegmentsIntersect(a,b,c,d) @0x408683 (proper OR point-on-segment, but any
//        shared/equal endpoint => no intersection), EdgeExists(CLink*) @0x40944d,
//        RemoveDedupLinks @0x4090e8, IsEar/Diagonal(i,k,poly) @0x4081b0 = InCone @0x408365 && Diagonalie @0x40820c,
//        RemovePolyVertex(j,n,poly) @0x4080cd (shifts left, does NOT shrink array),
//        AreaPoly2 @0x407bdd (written but NEVER CALLED).
//
// ----------------------------------------------------------------------------------------------
// CTriangDoc layout (sizeof = 0x118, RTC at 0x4130a0, ctor 0x403f40)
// ----------------------------------------------------------------------------------------------
class CTriangDoc : public CDocument            // CDocument base occupies 0x00..0x53
{
public:
    int         m_bTriangulateMode;  // +0x54  1 = Triangulate mode (ID 32784), 0 = Shortest Path mode (ID 32785). Saved as WORD.
    CNode       m_node58;            // +0x58  (used by view – selection / path endpoints; see fork D)
    CNode       m_node68;            // +0x68
    CNode       m_node78;            // +0x78
    CNodeArray  m_nodes;             // +0x88  the plotted points (in click order)
    CNodeArray  m_pathNodes;         // +0xA4  cleared on every triangulation (shortest-path result, fork C/D)
    CArray<CLink,CLink&> m_links;    // +0xC0  the triangulation edges (m_pData +0xC4, m_nSize +0xC8)
    CObList     m_constraints;       // +0xD4  constrained edges (CConstrainedLink*), ctor 0x40d970
    /* 8 bytes */                    // +0xF0  ctor 0x40dc00 (not used in this range)
    int         m_nMethod;           // +0xF8  0 None,1 Delaunay,2 C-Delaunay,3 Otectomy,4 C-Otectomy,5 Greedy,6 C-Greedy (NOT saved)
    int         m_nFileVersion;      // +0xFC  set to 2 at 0x40a3a0; saved as WORD (Triang1 contains 2)
    CPoint      m_pt100;             // +0x100 ctor 0x403560
    BOOL        m_bMatrices;         // +0x108 Floyd-Warshall matrices allocated
    int         m_nMatrix;           // +0x10C matrix dimension (node count at last build)
    int**       m_ppVia;             // +0x110 [n][n] intermediate vertex k, -1 = direct edge
    float**     m_ppDist;            // +0x114 [n][n] shortest distances, 32768.0f = "infinity"
};

// Triangulate-Points dialog (IDD 132, vtbl 0x410750): int m_nMethod @+0x60 (init 0).
// Radio BN_CLICKED handlers: 1003->1 @0x403d88, 1004->2 @0x403da8, 1005->0 @0x403dc8,
//                            1006->3 @0x403de8, 1007->4 @0x403e08, 1010->5 @0x403e28, 1011->6 @0x403e48

// @0x404300  CreateObject  (IMPLEMENT_DYNCREATE)   @0x40438b GetBaseClass  @0x4043d4 GetRuntimeClass
// @0x4043ef  operator>>(CArchive&, CTriangDoc*&)

// ==============================================================================================
// @0x404416
void CTriangDoc::Serialize(CArchive& ar)
{
    CLink link;                                          // 0x40c464 (reused for every loaded link)
    if (ar.IsStoring())
    {
        ar << (WORD)m_nFileVersion;                      // BUG: 16-bit
        ar << (WORD)m_bTriangulateMode;
        m_nodes.Serialize(ar);                           // WORD count + CArray<CNode>::Serialize
                                                         // -> default SerializeElements = raw bytes,
                                                         //    *including the CNode vtable pointer* (0x4109e8)
        ar << (WORD)m_links.GetSize();
        for (int i = 0; i < m_links.GetSize(); i++)
            m_links[i].Serialize(ar);                    // CLink::Serialize 0x40cac3
        m_constraints.Serialize(ar);
    }
    else
    {
        WORD w;
        ar >> w; m_nFileVersion     = w;                 // zero-extended
        ar >> w; m_bTriangulateMode = w;
        m_nodes.Serialize(ar);
        ar >> w; int nLinks = w;
        for (int i = 0; i < nLinks; i++)
        {
            link.Serialize(ar);                          // recomputes m_fLength on load
            m_links.Add(link);                           // 0x40e570
        }
        m_constraints.Serialize(ar);
    }
}
// Verified against the sample file "Triang1":
//   0002 | 0001 | 0004 0004 {vptr,266,-191,0}{..346,-466,1}{..654,-474,2}{..734,-226,3}
//   0005 | 5 x (0002 0002 {node}{node}) | 0000 (no constraints)
//   = Delaunay of 4 points: 4 hull edges + diagonal (346,-466)-(734,-226) (correct).
//   Note link endpoint indices are 0/1, not the node numbers (CNodeArray::Add renumbers).

// ==============================================================================================
// @0x40462b   called from OnTriangulatePoints (0x40a495) after the dialog returns IDOK
void CTriangDoc::Triangulate()
{
    m_links.RemoveAll();                 // 0x40e540 -> SetSize(0,-1)
    m_pathNodes.RemoveAll();

    if (m_nMethod == 1) { Delaunay(CNodeArray(m_nodes)); RemoveDuplicateLinks(); }
    if (m_nMethod == 2)   ConstrainedDelaunay();
    if (m_nMethod == 3)   Otectomy(CNodeArray(m_nodes));       // no RemoveDuplicateLinks
    if (m_nMethod == 4)   ConstrainedOtectomy(CNodeArray(m_nodes));
    if (m_nMethod == 5)   Greedy(CNodeArray(m_nodes));         // no RemoveDuplicateLinks -> every edge twice
    if (m_nMethod == 6)   ConstrainedGreedy();

    SetModifiedFlag(TRUE);               // vtbl+0x60
    UpdateAllViews(NULL);                // MFC #5607
    // NOTE: Floyd-Warshall matrices (+0x108..) are not invalidated here.
}

// ==============================================================================================
// @0x4047f0   Brute-force Delaunay: O(n^4) empty-circumcircle test.  Appends to m_links.
void CTriangDoc::Delaunay(CNodeArray nodes)
{
    int n = nodes.GetSize();
    CCircle circle;                                       // ONE object reused for all triples
    for (int i = 0; i < n - 2; i++)
      for (int j = i + 1; j < n - 1; j++)
      {
        if (j == i) continue;                             // (redundant tests in original)
        for (int k = j + 1; k < n; k++)
        {
            if (k == i || k == j) continue;
            circle.SetFrom3(nodes.GetAt(i), nodes.GetAt(j), nodes.GetAt(k));   // 0x40d36e

            BOOL bEmpty = TRUE;
            for (int l = 0; l < n; l++)
            {
                if (l == i || l == j || l == k) continue;
                if (circle.Contains(nodes.GetAt(l))) { bEmpty = FALSE; break; }  // strict <
            }
            if (!bEmpty) continue;

            CLink e1, e2, e3;
            e1.AddNode(nodes.GetAt(i)); e1.AddNode(nodes.GetAt(j));
            e2.AddNode(nodes.GetAt(j)); e2.AddNode(nodes.GetAt(k));
            e3.AddNode(nodes.GetAt(i)); e3.AddNode(nodes.GetAt(k));
            m_links.Add(e1); m_links.Add(e2); m_links.Add(e3);   // shared edges added twice;
        }                                                        // caller must dedupe
      }
}

// @0x40d36e  (CCircle, shown here because Delaunay depends on it)
void CCircle::SetFrom3(CNode a, CNode b, CNode c)
{
    int D = Area2(a, b, c);                    // (b-a)x(c-a), 32-bit
    if ((double)D != 0.0)                      // BUG: if collinear, centre is NOT updated - the
    {                                          //      previous triple's centre is reused below.
        int a2 = a.x*a.x + a.y*a.y;            // BUG: all 32-bit int arithmetic (overflow for
        int b2 = b.x*b.x + b.y*b.y;            //      coordinates beyond ~1000-1500 units)
        int c2 = c.x*c.x + c.y*c.y;
        int ux = ((b.y-c.y)*a2 + (c.y-a.y)*b2 + (a.y-b.y)*c2) / (2*D);   // BUG: integer division
        int uy = ((c.x-b.x)*a2 + (a.x-c.x)*b2 + (b.x-a.x)*c2) / (2*D);   //      truncates centre
        m_centre.SetXY(ux, uy);
    }
    m_dRadius = m_centre.Distance(a);          // radius from the (truncated) centre to a only (float)
}
// @0x40d5f7
BOOL CCircle::Contains(CNode p)
{
    return m_dRadius * m_dRadius > m_centre.DistSq(p);   // strict: on-circle => "outside"
}

// ==============================================================================================
// @0x404cb3   "Constricted" (constrained) Delaunay
void CTriangDoc::ConstrainedDelaunay()
{
    CLink link;  CNodeArray left, right;

    Delaunay(CNodeArray(m_nodes));
    RemoveDuplicateLinks();                                      // 0x4090e8

    POSITION pos = m_constraints.GetHeadPosition();
    while (pos)
    {
        CLink* c = (CLink*)m_constraints.GetNext(pos);
        if (EdgeExists(c)) continue;                             // 0x40944d

        for (int i = 0; i <= m_links.GetUpperBound(); i++)
        {
            link = m_links[i];
            if (!SegmentsIntersect(c->GetAt(0), c->GetAt(1), link.GetAt(0), link.GetAt(1)))
                continue;
            if (Left(c->GetAt(0), c->GetAt(1), link.GetAt(0)))
                { left.Add(link.GetAt(0)); right.Add(link.GetAt(1)); }
            else if (Left(c->GetAt(0), c->GetAt(1), link.GetAt(1)))
                { left.Add(link.GetAt(1)); right.Add(link.GetAt(0)); }
            // (if neither endpoint is strictly left - e.g. collinear - nothing is recorded)
            m_links.RemoveAt(i, 1);  i--;
        }
        left.Add(c->GetAt(0));  left.Add(c->GetAt(1));
        right.Add(c->GetAt(0)); right.Add(c->GetAt(1));
        left.RemoveDuplicates(); right.RemoveDuplicates();

        m_links.Add(*c);
        // BUG: each side is re-triangulated with *unconstrained* Delaunay of its vertex set:
        //      the convex hull of those vertices may extend outside the cavity, producing edges
        //      that cross/overlap existing edges; and no RemoveDuplicateLinks() afterwards.
        if (left.GetSize()  >= 2) Delaunay(CNodeArray(left));
        if (right.GetSize() >= 2) Delaunay(CNodeArray(right));
        left.RemoveAll(); right.RemoveAll();
    }
}

// ==============================================================================================
// @0x405333   Greedy triangulation (shortest compatible edge first) - intended
void CTriangDoc::Greedy(CNodeArray nodes)
{
    CArray<CLink,CLink&> cand;                                   // 0x40e480
    CLink tmp;
    BOOL bCross = FALSE;
    int n = nodes.GetSize();

    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++)                              // NOTE: both (i,j) and (j,i)
            if (nodes.GetAt(i).Distance(nodes.GetAt(j)) != 0.0f) //   (skips i==j and duplicates)
            {
                CLink l; l.AddNode(nodes.GetAt(i)); l.AddNode(nodes.GetAt(j));
                cand.Add(l);
            }

    // Bubble sort by length.
    // BUG: bound is n (number of NODES) not cand.GetSize() (= n(n-1)), and inner loop starts at 2
    //      so cand[0] is never compared.  The list is effectively NOT sorted.
    for (int a = n; a > 1; a--)
        for (int b = 2; b < n; b++)
            if (cand[b].m_fLength < cand[b-1].m_fLength)
            {
                tmp = cand[b-1]; cand[b-1] = cand[b]; cand[b] = tmp;
            }

    n = cand.GetSize();
    for (int i = 0; i < n; i++)
    {
        int nLinks = m_links.GetSize();
        for (int k = 0; k < nLinks; k++)
        {
            bCross = SegmentsIntersect(m_links[k].GetAt(0), m_links[k].GetAt(1),
                                       cand[i].GetAt(0),    cand[i].GetAt(1));
            if (bCross) break;
        }
        if (!bCross) m_links.Add(cand[i]);   // reversed duplicate (j,i) is not seen as crossing
    }                                        // -> each edge stored twice
}

// ==============================================================================================
// @0x405808   Constrained Greedy - same template as ConstrainedDelaunay, with Greedy.
void CTriangDoc::ConstrainedGreedy()
{
    CLink link;  CNodeArray left, right;

    Greedy(CNodeArray(m_nodes));
    RemoveDuplicateLinks();

    POSITION pos = m_constraints.GetHeadPosition();
    while (pos)
    {
        CLink* c = (CLink*)m_constraints.GetNext(pos);
        if (EdgeExists(c)) continue;
        for (int i = 0; i <= m_links.GetUpperBound(); i++)
        {
            link = m_links[i];
            if (!SegmentsIntersect(c->GetAt(0), c->GetAt(1), link.GetAt(0), link.GetAt(1))) continue;
            if (Left(c->GetAt(0), c->GetAt(1), link.GetAt(0)))
                { left.Add(link.GetAt(0)); right.Add(link.GetAt(1)); }
            else if (Left(c->GetAt(0), c->GetAt(1), link.GetAt(1)))
                { left.Add(link.GetAt(1)); right.Add(link.GetAt(0)); }
            m_links.RemoveAt(i, 1);  i--;
        }
        left.Add(c->GetAt(0));  left.Add(c->GetAt(1));
        right.Add(c->GetAt(0)); right.Add(c->GetAt(1));
        left.RemoveDuplicates(); right.RemoveDuplicates();
        m_links.Add(*c);
        // Greedy() tests candidates against ALL existing links, so refilling is geometrically
        // safe here (unlike ConstrainedDelaunay), but edges come out duplicated and unsorted.
        if (left.GetSize()  >= 2) Greedy(CNodeArray(left));
        if (right.GetSize() >= 2) Greedy(CNodeArray(right));
        left.RemoveAll(); right.RemoveAll();
    }
}

// ==============================================================================================
// @0x405e33   "By Otectomy" = ear clipping. Treats the nodes, in click order, as a simple polygon.
void CTriangDoc::Otectomy(CNodeArray nodes)
{
    CNode a, b;  CPoint p, q;
    int n = nodes.GetSize();

    for (int i = 0; i < n - 1; i++)                     // polygon boundary edges
    {
        p = nodes.GetAt(i).GetPoint();  q = nodes.GetAt(i + 1).GetPoint();
        a.SetXY(p.x, p.y);  b.SetXY(q.x, q.y);
        CLink* pl = new CLink;                          // BUG: leaked (never deleted)
        pl->AddNode(a);  pl->AddNode(b);                // virtual slot +0x14
        m_links.Add(*pl);
    }
    // closing edge  -  BUG: with n == 0 this reads GetAt(0)/GetAt(-1) of an empty array (crash);
    //                  n == 1 / 2 give zero-length / duplicate links.
    p = nodes.GetAt(0).GetPoint();  q = nodes.GetAt(n - 1).GetPoint();
    a.SetXY(p.x, p.y);  b.SetXY(q.x, q.y);
    CLink* pl = new CLink;                              // BUG: leaked
    pl->AddNode(a);  pl->AddNode(b);
    m_links.Add(*pl);

    EarClip(n, CNodeArray(nodes));
    // BUG: no orientation check. InCone/Left assume counter-clockwise order; AreaPoly2 (0x407bdd)
    //      exists but is never called.  Clockwise input -> no ear found -> silently incomplete.
}

// @0x40628a   recursive ear removal
void CTriangDoc::EarClip(int n, CNodeArray poly)
{
    CNode a, b, u, v;  CLink diag;
    if (n <= 3) return;
    for (int i = 0; i < n; i++)
    {
        int j = (i + 1) % n;
        int k = (i + 2) % n;
        if (!IsDiagonal(i, k, &poly)) continue;          // 0x4081b0: InCone && Diagonalie
                                                         // BUG: those use poly.GetSize() (physical size,
                                                         //      never shrinks) instead of n
        a.SetPoint(poly.GetAt(i).GetPoint());
        b.SetPoint(poly.GetAt(k).GetPoint());
        diag.AddNode(a);  diag.AddNode(b);
        m_links.Add(diag);
        RemovePolyVertex(j, n, &poly);                   // 0x4080cd: shift left, no shrink
        EarClip(n - 1, CNodeArray(poly));                // recursion depth n-3, O(n) copy per level
        return;
    }
    // no ear found: returns silently (non-simple / clockwise / degenerate polygon)
}

// ==============================================================================================
// @0x406572   Constrained Otectomy
void CTriangDoc::ConstrainedOtectomy(CNodeArray nodes)
{
    CLink link;  CNodeArray left, right;  CPoint p, q;

    Otectomy(CNodeArray(m_nodes));
    RemoveDuplicateLinks();
    int nUnused = nodes.GetSize();                        // computed, never used

    POSITION pos = m_constraints.GetHeadPosition();
    while (pos)
    {
        CLink* c = (CLink*)m_constraints.GetNext(pos);
        // NOTE: unlike the other two constrained variants, no EdgeExists(c) check here.
        for (int i = 0; i <= m_links.GetUpperBound(); i++)
        {
            link = m_links[i];
            if (!SegmentsIntersect(c->GetAt(0), c->GetAt(1), link.GetAt(0), link.GetAt(1))) continue;
            if (Left(c->GetAt(0), c->GetAt(1), link.GetAt(0)))
                { left.Add(link.GetAt(0)); right.Add(link.GetAt(1)); }
            else if (Left(c->GetAt(0), c->GetAt(1), link.GetAt(1)))
                { left.Add(link.GetAt(1)); right.Add(link.GetAt(0)); }
            m_links.RemoveAt(i, 1);  i--;
        }
        left.Add(c->GetAt(0));  left.Add(c->GetAt(1));
        right.Add(c->GetAt(0)); right.Add(c->GetAt(1));
        left.RemoveDuplicates(); right.RemoveDuplicates();
        m_links.Add(*c);
        // BUG: EarClip needs the cavity's vertices in boundary order; left/right are in the order
        //      the crossing links happened to be stored (plus c0,c1 appended) -> self-intersecting
        //      "polygon" -> wrong or missing diagonals.
        if (left.GetSize()  >= 2) EarClip(left.GetSize(),  CNodeArray(left));
        if (right.GetSize() >= 2) EarClip(right.GetSize(), CNodeArray(right));
        left.RemoveAll(); right.RemoveAll();
    }
}

// ==============================================================================================
// @0x406c0b   All-pairs shortest paths over the triangulation (Floyd-Warshall).
//             Called from the view in Shortest-Path mode (0x402aa4).
void CTriangDoc::ComputeShortestPaths()
{
    CLink link;  CNode a, b;
    int nLinks = m_links.GetSize();

    m_nMatrix = m_nodes.GetSize();                       // BUG: overwritten BEFORE the old matrices
    float** adj = (float**)operator new(m_nMatrix * 4);  //      are freed with it (below)

    if (m_bMatrices)
    {
        for (int i = 0; i < m_nMatrix; i++)              // uses NEW size on OLD arrays:
        {                                                //   more nodes -> frees garbage pointers
            operator delete(m_ppVia[i]);                 //   fewer nodes -> leaks rows
            operator delete(m_ppDist[i]);
        }
        operator delete(m_ppVia);
        operator delete(m_ppDist);
    }
    m_bMatrices = TRUE;
    m_ppVia  = (int**)  operator new(m_nMatrix * 4);
    m_ppDist = (float**)operator new(m_nMatrix * 4);
    for (int i = 0; i < m_nMatrix; i++)
    {
        adj[i]      = (float*)operator new(m_nMatrix * 4);
        m_ppVia[i]  = (int*)  operator new(m_nMatrix * 4);
        m_ppDist[i] = (float*)operator new(m_nMatrix * 4);
    }
    for (int i = 0; i < m_nMatrix; i++)
        for (int j = 0; j < m_nMatrix; j++)
            adj[i][j] = 0;

    // adjacency by coordinate matching, O(n^2 * L) - link endpoint indices are useless (0/1)
    for (int i = 0; i < m_nMatrix; i++)
      for (int j = 0; j < m_nMatrix; j++)
        for (int k = 0; k < nLinks; k++)
        {
            link = m_links[k];
            a = link.GetAt(0);  b = link.GetAt(1);
            if ((a.GetPoint() == m_nodes.GetAt(i).GetPoint() && b.GetPoint() == m_nodes.GetAt(j).GetPoint()) ||
                (b.GetPoint() == m_nodes.GetAt(i).GetPoint() && a.GetPoint() == m_nodes.GetAt(j).GetPoint()))
                adj[i][j] = link.m_fLength;
        }

    for (int i = 0; i < m_nMatrix; i++)
        for (int j = 0; j < m_nMatrix; j++)
        {
            m_ppDist[i][j] = (adj[i][j] == 0.0f) ? 32768.0f : adj[i][j];   // "infinity" = 32768
            m_ppVia[i][j]  = -1;
        }
    for (int i = 0; i < m_nMatrix; i++) m_ppDist[i][i] = 0;

    for (int k = 0; k < m_nMatrix; k++)
      for (int i = 0; i < m_nMatrix; i++)
        for (int j = 0; j < m_nMatrix; j++)
            if (m_ppDist[i][k] + m_ppDist[k][j] < m_ppDist[i][j])
            {
                m_ppDist[i][j] = m_ppDist[i][k] + m_ppDist[k][j];
                m_ppVia[i][j]  = k;
            }

    for (int i = 0; i < m_nMatrix; i++) operator delete(adj[i]);
    operator delete(adj);
}
