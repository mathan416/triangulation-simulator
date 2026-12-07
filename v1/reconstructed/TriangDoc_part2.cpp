// TriangDoc_part2.cpp
// Reconstructed (decompiled by hand) from Triang.exe (1998, MSVC 4.x, MFC 4.0, unoptimised build).
// Covers code range 0x407527 - 0x40ad7c: geometry primitives (O'Rourke-style),
// ear-clipping helpers, link bookkeeping, shortest-path reconstruction, distances dialog,
// document housekeeping, command / update-UI handlers, and CNode helpers that live here.
//
// Each function is tagged with its address.  Names are inferred.  Comments marked
// "BUG" are discussed in notes/C_doc2.md.
//
// ---------------------------------------------------------------------------------------
// Inferred CTriangDoc layout (offsets from `this`):
//   +0x54  BOOL        m_bTriangulateMode   // 1 = Triangulate mode, 0 = Shortest Path mode
//   +0x58  CNode       m_lastNode           // scratch node touched by NewNode()
//   +0x68  CNode       m_startNode          // shortest-path endpoints (set by the view)
//   +0x78  CNode       m_endNode
//   +0x88  CNodeArray  m_nodes              // the point set, in click order
//   +0xa4  CNodeArray  m_path               // node sequence of current shortest path
//   +0xc0  CArray<CLink,CLink&> m_links     // triangulation edges (32-byte CLink by value)
//   +0xd4  CObList     m_constrainedLinks   // CConstrainedLink* (owned)
//   +0xf0  CSize       m_sizeDoc            // (800, 900)
//   +0xf8  int         m_nMethod            // 0 none,1 Del,2 cDel,3 ear,4 cEar,5 greedy,6 cGreedy
//   +0xfc  UINT        m_nPenWidth          // 2
//   +0x100 CPen        m_penCur
//   +0x108 BOOL        m_bMatricesAllocated
//   +0x10c int         m_nMatrix            // dimension of the Floyd matrices
//   +0x110 int**       m_next               // Floyd-Warshall "via" matrix, -1 = direct
//   +0x114 float**     m_dist               // Floyd-Warshall distances, 32768.0f = infinity
// ---------------------------------------------------------------------------------------

#define INFINITE_DIST 32768.0f          // float constant @0x41090c (0x47000000)

// ======================================================================================
//                                   Shortest path
// ======================================================================================

// @0x407548   (no callers found - convenience overload)
void CTriangDoc::FindPath(CNode a, CNode b)
{
    FindPath(a.GetPoint(), b.GetPoint());
}

// @0x407610   called from CTriangView mouse-up (0x402abc) right after FloydWarshall()
void CTriangDoc::FindPath(CPoint ptFrom, CPoint ptTo)
{
    int n = m_nodes.GetSize();
    m_path.RemoveAll();

    int iFrom;          // BUG(C-4): never initialised - garbage if no node matches ptFrom
    int iTo;            //           (same for ptTo)
    for (int i = 0; i < n; i++)
    {
        if (m_nodes.GetAt(i).GetPoint() == ptFrom) iFrom = i;
        if (m_nodes.GetAt(i).GetPoint() == ptTo)   iTo   = i;
    }
    BuildPath(iFrom, iTo);
}

// @0x407769   recursive Floyd-Warshall path reconstruction
void CTriangDoc::BuildPath(int i, int j)
{
    m_path.Add(m_nodes.GetAt(i));                 // virtual Add (vtbl+0x14)

    int k = m_next[i][j];

    // BUG(C-1): every recursive call rescans the whole n*n matrix and overwrites
    // "infinity" with 0.  ShowDistances() runs right after this and therefore reports
    // 0 instead of "no path" for disconnected nodes.  Also O(L*n^2) work.
    int n = m_nodes.GetSize();
    for (int a = 0; a < n; a++)
        for (int b = 0; b < n; b++)
            if (m_dist[a][b] == INFINITE_DIST)
                m_dist[a][b] = 0;

    if (k != -1)
    {
        BuildPath(i, k);
        m_path.Add(m_nodes.GetAt(k));
        BuildPath(k, j);
    }
    // BUG(C-2): when i and j are NOT connected, m_next[i][j] is also -1, so the
    // "path" becomes the straight segment i -> j, indistinguishable from a real edge.
    m_path.Add(m_nodes.GetAt(j));
    // (Intermediate nodes are added up to 3 times; harmless for drawing a polyline.)
}

// @0x407953   called from the view after FindPath(); fills the "Distances" dialog (IDD 134)
void CTriangDoc::ShowDistances()
{
    CDistanceDlg dlg(NULL);                                   // ctor @0x403b00

    dlg.m_fStraightLine = m_endNode.Distance(m_startNode);    // IDC 1009 (dlg+0x60)
    int i = m_nodes.Find(m_startNode);                        // @0x40b94d
    int j = m_nodes.Find(m_endNode);
    dlg.m_fUsingEdges   = m_dist[i][j];                       // IDC 1008 (dlg+0x64)
                                                              // (0 if unreachable - see C-1)
    UpdateAllViews(NULL, 0, NULL);
    dlg.DoModal();
}

// ======================================================================================
//                 Geometry primitives (O'Rourke, "Computational Geometry in C")
// ======================================================================================

// @0x407ab7   twice the signed area of triangle abc (int arithmetic, logical coords y-up)
int CTriangDoc::Area2(CNode a, CNode b, CNode c)
{
    CPoint pa = a.GetPoint(), pb = b.GetPoint(), pc = c.GetPoint();
    return pa.x * pb.y - pa.y * pb.x
         + pa.y * pc.x - pa.x * pc.y
         + pb.x * pc.y - pc.x * pb.y;
}

// @0x407bdd   twice the signed area of the polygon m_nodes (fan from vertex 0).
// NOTE: never called - polygon orientation is never checked (BUG C-3).
int CTriangDoc::AreaPoly2()
{
    int sum = 0;
    for (int i = 1; i < m_nodes.GetSize() - 1; i++)
        sum += Area2(m_nodes.GetAt(0), m_nodes.GetAt(i), m_nodes.GetAt(i + 1));
    return sum;
}

// @0x407ce1   TRUE iff c lies strictly inside closed segment ab (a,b,c collinear).
// Deviation from O'Rourke: returns FALSE if any two of a,b,c coincide.
BOOL CTriangDoc::Between(CNode a, CNode b, CNode c)
{
    if (!Collinear(a, b, c))
        return FALSE;

    CPoint pa = a.GetPoint(), pb = b.GetPoint(), pc = c.GetPoint();
    if (pa == pb || pb == pc || pa == pc)
        return FALSE;

    if (pa.x != pb.x)
        return (pa.x <= pc.x && pc.x <= pb.x) || (pa.x >= pc.x && pc.x >= pb.x);
    else
        return (pa.y <= pc.y && pc.y <= pb.y) || (pa.y >= pc.y && pc.y >= pb.y);
}

// @0x407fbd
BOOL CTriangDoc::Collinear(CNode a, CNode b, CNode c)
{
    return Area2(a, b, c) == 0;
}

// @0x408e99
BOOL CTriangDoc::Left(CNode a, CNode b, CNode c)
{
    return Area2(a, b, c) > 0;
}

// @0x408fae
BOOL CTriangDoc::LeftOn(CNode a, CNode b, CNode c)
{
    return Area2(a, b, c) >= 0;
}

// @0x4090be
BOOL CTriangDoc::Xor(BOOL x, BOOL y)
{
    return !x ^ !y;
}

// @0x408a22   proper intersection (interiors cross at a single point)
BOOL CTriangDoc::IntersectProp(CNode a, CNode b, CNode c, CNode d)
{
    if (Collinear(a, b, c) || Collinear(a, b, d) ||
        Collinear(c, d, a) || Collinear(c, d, b))
        return FALSE;

    return Xor(Left(a, b, c), Left(a, b, d)) &&
           Xor(Left(c, d, a), Left(c, d, b));
}

// @0x408683   segments ab and cd intersect (proper, or improper via Between)
// Used by Diagonalie and by the Greedy / constrained algorithms (0x404e84, 0x4056be,
// 0x4059a5, 0x406736).  Because Between() rejects coincident points, two segments
// that merely share an endpoint are NOT reported as intersecting (desired for
// triangulations) - but two distinct nodes at the same coordinates are also invisible.
BOOL CTriangDoc::Intersect(CNode a, CNode b, CNode c, CNode d)
{
    if (IntersectProp(a, b, c, d))
        return TRUE;
    if (Between(a, b, c) || Between(a, b, d) ||
        Between(c, d, a) || Between(c, d, b))
        return TRUE;
    return FALSE;
}

// ======================================================================================
//                        Ear clipping ("Otectomy") helpers
// ======================================================================================

// @0x4081b0   (called by ear-clipping driver @0x40628a)
// O'Rourke uses InCone(a,b) && InCone(b,a) && Diagonalie(a,b); only one InCone here.
BOOL CTriangDoc::Diagonal(int i, int j, CNodeArray& P)
{
    return InCone(i, j, P) && Diagonalie(i, j, P);
}

// @0x40820c   segment P[i]P[j] crosses no polygon edge not incident to i or j
// NOTE: n = P.GetSize(), not the live vertex count passed to the driver (see C-6).
BOOL CTriangDoc::Diagonalie(int i, int j, CNodeArray& P)
{
    int n = P.GetSize();
    for (int c = 0; c < n; c++)
    {
        int c1 = (c + 1) % n;
        if (c != i && c1 != i && c != j && c1 != j)
            if (Intersect(P.GetAt(i), P.GetAt(j), P.GetAt(c), P.GetAt(c1)))
                return FALSE;
    }
    return TRUE;
}

// @0x408365   is P[j] inside the cone at vertex P[i]?  (assumes CCW polygon)
BOOL CTriangDoc::InCone(int i, int j, CNodeArray& P)
{
    int n   = P.GetSize();                 // see C-6
    int i1  = (i + 1) % n;
    int in1 = (i + n - 1) % n;

    if (LeftOn(P.GetAt(in1), P.GetAt(i), P.GetAt(i1)))          // convex vertex
        return Left(P.GetAt(i), P.GetAt(j), P.GetAt(in1)) &&
               Left(P.GetAt(j), P.GetAt(i), P.GetAt(i1));

    // reflex vertex.  O'Rourke uses LeftOn here; Left is slightly more permissive
    // in collinear configurations (minor, C-7).
    return !(Left(P.GetAt(i), P.GetAt(j), P.GetAt(i1)) &&
             Left(P.GetAt(j), P.GetAt(i), P.GetAt(in1)));
}

// @0x4080cd   remove vertex i from the first n entries by shifting left.
// The CNodeArray is NOT shrunk; the last entry stays duplicated (see C-6).
void CTriangDoc::ClipEar(int i, int n, CNodeArray& P)
{
    CNode tmp;
    for (int k = i; k < n - 1; k++)
    {
        tmp = P.GetAt(k + 1);
        P.SetAt(k, tmp);                   // @0x40b88d
    }
}

// ======================================================================================
//                                 Link bookkeeping
// ======================================================================================

// @0x4090e8   remove duplicate (undirected) links from m_links.
// Called after Delaunay (0x4046a8), constrained Delaunay (0x404d4d) and the
// constrained ear / greedy variants (0x405889, 0x406610).
void CTriangDoc::RemoveDuplicateLinks()
{
    CNode n0, n1;
    CPoint p0, p1;
    int count = 0;

    for (int i = 0; i < m_links.GetSize(); i++)
    {
        count = CountLinks(m_links[i].GetAt(0), m_links[i].GetAt(1));   // @0x409767
        while (count >= 2)
        {
            p0 = m_links[i].GetAt(0).GetPoint();
            p1 = m_links[i].GetAt(1).GetPoint();
            for (int j = 0; j <= m_links.GetUpperBound(); j++)
            {
                n0 = m_links[j].GetAt(0);
                n1 = m_links[j].GetAt(1);
                if ((n0.GetPoint() == p0 && n1.GetPoint() == p1) ||
                    (n1.GetPoint() == p0 && n0.GetPoint() == p1))
                {
                    // BUG(C-5): removes the FIRST match, which can be at j <= i.
                    // The element after i then shifts into slot i and is skipped by i++.
                    m_links.RemoveAt(j, 1);
                    count--;
                    break;
                }
            }
        }
    }
}

// @0x40944d   does an (undirected) link a-b already exist?   (by value: CLink = 2 nodes)
BOOL CTriangDoc::LinkExists(CLink link)
{
    CNode a = link.GetAt(0), b = link.GetAt(1);
    CLink tmp;
    for (int i = 0; i <= m_links.GetUpperBound(); i++)
    {
        tmp = m_links[i];                                     // full copy each iteration
        CNode c = tmp.GetAt(0), d = tmp.GetAt(1);
        if ((c.GetPoint() == a.GetPoint() || c.GetPoint() == b.GetPoint()) &&
            (d.GetPoint() == b.GetPoint() || d.GetPoint() == a.GetPoint()))
            return TRUE;
    }
    return FALSE;
}

// @0x409767   number of links joining a and b (either direction)
int CTriangDoc::CountLinks(CNode a, CNode b)
{
    CPoint pa = a.GetPoint(), pb = b.GetPoint();
    int count = 0;
    CLink tmp;
    for (int i = 0; i <= m_links.GetUpperBound(); i++)
    {
        tmp = m_links[i];
        CPoint c = tmp.GetAt(0).GetPoint(), d = tmp.GetAt(1).GetPoint();
        if ((c == pa && d == pb) || (d == pa && c == pb))
            count++;
    }
    return count;
}

// @0x4099db   same, over the constrained-link list   (no callers found)
int CTriangDoc::CountConstrainedLinks(CNode a, CNode b)
{
    CPoint pa = a.GetPoint(), pb = b.GetPoint();
    int count = 0;
    POSITION pos = m_constrainedLinks.GetHeadPosition();
    while (pos != NULL)
    {
        CConstrainedLink* pL = (CConstrainedLink*)m_constrainedLinks.GetNext(pos);
        CPoint c = pL->GetAt(0).GetPoint(), d = pL->GetAt(1).GetPoint();
        if ((c == pa && d == pb) || (d == pa && c == pb))
            count++;
    }
    return count;
}

// @0x409f0c   remove every link equal to `link`   (no callers found - dead code)
void CTriangDoc::RemoveLink(CLink link)
{
    CPoint a = link.GetAt(0).GetPoint(), b = link.GetAt(1).GetPoint();
    CLink tmp;
    for (int i = 0; i <= m_links.GetUpperBound(); i++)
    {
        tmp = m_links[i];
        CPoint c = tmp.GetAt(0).GetPoint(), d = tmp.GetAt(1).GetPoint();
        if ((c == a && d == b) || (d == a && c == b))
            m_links.RemoveAt(i, 1);        // no i-- : skips the following element
    }
}

// ======================================================================================
//         Object factories (Scribble-tutorial style "NewStroke" equivalents)
// ======================================================================================

// @0x409c13   called from the view on left-click (0x402275, 0x4025e7, 0x402614)
CNode* CTriangDoc::NewNode()
{
    CNode* pNode = new CNode;
    m_lastNode.SetIndex(pNode->GetIndex());
    m_lastNode.SetPoint(pNode->GetPoint());
    SetModifiedFlag();
    return pNode;
}

// @0x409cdd   (no callers)
CNodeArray* CTriangDoc::NewNodeArray()
{
    CNodeArray* pArr = new CNodeArray;
    for (int i = 0; i < pArr->GetSize(); i++)     // always empty - no-op
        m_nodes.Add(pArr->GetAt(i));
    SetModifiedFlag();
    return pArr;
}

// @0x409ddc   (no callers)
CLink* CTriangDoc::NewLink()
{
    CLink* pLink = new CLink;
    SetModifiedFlag();
    return pLink;
}

// @0x409e74   called from the view (0x402631) when a constraint edge is drawn
CConstrainedLink* CTriangDoc::NewConstrainedLink()
{
    CConstrainedLink* pLink = new CConstrainedLink;
    SetModifiedFlag();
    return pLink;
}

// ======================================================================================
//                               Document housekeeping
// ======================================================================================

// @0x40a22a
void CTriangDoc::DeleteContents()
{
    while (!m_constrainedLinks.IsEmpty())
        delete m_constrainedLinks.RemoveHead();

    if (m_bMatricesAllocated)
    {
        for (int i = 0; i < m_nMatrix; i++)
        {
            delete m_next[i];             // operator delete (#731) on new[]'d rows;
            delete m_dist[i];             // benign with MSVC for POD, but should be delete[]
        }
        delete m_next;
        delete m_dist;
        m_bMatricesAllocated = FALSE;
    }
    m_links.RemoveAll();
    m_nodes.RemoveAll();
    m_path.RemoveAll();
    m_bTriangulateMode = TRUE;
    CDocument::DeleteContents();
}

// @0x40a391
void CTriangDoc::InitDocument()
{
    m_nPenWidth = 2;
    m_penCur.CreatePen(PS_SOLID, m_nPenWidth, RGB(0, 0, 0));
    m_sizeDoc = CSize(800, 900);
    m_bTriangulateMode   = TRUE;
    m_bMatricesAllocated = FALSE;
    m_nMatrix            = 0;
}

// @0x40a419
BOOL CTriangDoc::OnOpenDocument(LPCTSTR lpszPathName)   // MFC #4316 base call
{
    if (!CDocument::OnOpenDocument(lpszPathName))
        return FALSE;
    InitDocument();
    return TRUE;
}

// ======================================================================================
//                         Command handlers / update-UI handlers
// ======================================================================================

// @0x40a459   ID_EDIT_CLEAR_ALL (57633)
void CTriangDoc::OnEditClearAll()
{
    DeleteContents();
    SetModifiedFlag();
    UpdateAllViews(NULL);
}

// @0x40a495   ID_TOOLS_TRIANGULATEPOINTS (32778, F12)
void CTriangDoc::OnToolsTriangulatePoints()
{
    CTriangulateDlg dlg(NULL);          // IDD 132, ctor @0x403cb0, m_nMethod = 0
    if (dlg.DoModal() == IDOK)
    {
        m_nMethod = dlg.m_nMethod;       // dlg+0x60
        Triangulate();                   // dispatcher @0x40462b
    }
}
// CTriangulateDlg radio handlers (BN_CLICKED, @0x403d88..0x403e48) set m_nMethod:
//   1003 Delaunay=1  1004 Constricted Delaunay=2  1005 None=0
//   1006 By Otectomy=3  1007 Constricted By Otectomy=4  1010 Greedy=5  1011 Constricted Greedy=6
// Dispatcher: 1->0x4047f0 (+RemoveDuplicateLinks) 2->0x404cb3 3->0x405e33 4->0x406572
//             5->0x405333 6->0x405808.   Mapping is consistent.
// No DDX_Radio and no radio initially checked: the dialog always reopens on "None".

// @0x40a51e   UPDATE_COMMAND_UI ID_EDIT_CLEAR_ALL
// @0x40a596   UPDATE_COMMAND_UI ID_TOOLS_TRIANGULATEPOINTS   (identical body)
void CTriangDoc::OnUpdateEditClearAll(CCmdUI* pCmdUI)
{
    // BUG(C-8): three successive Enable() calls - only the LAST one has any effect.
    pCmdUI->Enable(!m_constrainedLinks.IsEmpty());
    pCmdUI->Enable(m_links.GetSize() <= 0);
    pCmdUI->Enable(!m_nodes.IsEmpty());
}

// @0x40a60e   UPDATE_COMMAND_UI ID_TOOLS_SHORTESTPATH (32785)
void CTriangDoc::OnUpdateToolsShortestPath(CCmdUI* pCmdUI)
{
    pCmdUI->Enable(!m_constrainedLinks.IsEmpty());     // overridden
    pCmdUI->Enable(m_links.GetSize() <= 0);            // overridden
    pCmdUI->Enable(!m_nodes.IsEmpty());
    pCmdUI->SetCheck(!m_bTriangulateMode);
}

// @0x40a69d   UPDATE_COMMAND_UI ID_TOOLS_TRIANGULATE (32784)
void CTriangDoc::OnUpdateToolsTriangulate(CCmdUI* pCmdUI)
{
    pCmdUI->Enable(!m_constrainedLinks.IsEmpty());     // overridden
    pCmdUI->Enable(m_links.GetSize() <= 0);            // overridden
    pCmdUI->Enable(!m_nodes.IsEmpty());
    pCmdUI->SetCheck(m_bTriangulateMode);
}

// @0x40a727   ID_TOOLS_SHORTESTPATH
void CTriangDoc::OnToolsShortestPath() { m_bTriangulateMode = FALSE; }

// @0x40a747   ID_TOOLS_TRIANGULATE
void CTriangDoc::OnToolsTriangulate()  { m_bTriangulateMode = TRUE; }

// ======================================================================================
//            CNode members that the linker placed in this range (vtbl 0x4109e8)
//   layout: { vptr; CPoint m_pt (+4,+8); int m_nIndex (+0xc) }   sizeof == 16
// ======================================================================================

// @0x40a767
CNode::CNode()                         { m_nIndex = 0; }
// @0x40a7eb
CNode::CNode(CPoint pt)                { m_pt = pt; m_nIndex = 0; }
// @0x40a882
CNode::CNode(CPoint pt, int nIndex)    { m_pt = pt; m_nIndex = nIndex; }
// @0x40a918
CNode::CNode(const CNode& o)           { m_nIndex = o.m_nIndex; m_pt = o.m_pt; }
// @0x40a9b6
const CNode& CNode::operator=(const CNode& o) { m_nIndex = o.m_nIndex; m_pt = o.m_pt; return *this; }
// @0x40a9f0
void   CNode::SetIndex(int n)          { m_nIndex = n; }
// @0x40aa11
int    CNode::GetIndex()               { return m_nIndex; }
// @0x40aa2d
void   CNode::SetPoint(CPoint pt)      { m_pt = pt; }
// @0x40aa56
CPoint CNode::GetPoint()               { return m_pt; }

// @0x40aa84   draw node as a 10x10 '+' in the given colour
BOOL CNode::DrawNode(CDC* pDC, BYTE r, BYTE g, BYTE b)
{
    CPen pen;
    if (!pen.CreatePen(PS_SOLID, 2, RGB(r, g, b)))
        return FALSE;
    CPen* pOld = pDC->SelectObject(&pen);
    pDC->MoveTo(m_pt);
    pDC->LineTo(m_pt.x + 5, m_pt.y);
    pDC->LineTo(m_pt.x - 5, m_pt.y);
    pDC->MoveTo(m_pt);
    pDC->LineTo(m_pt.x, m_pt.y + 5);
    pDC->LineTo(m_pt.x, m_pt.y - 5);
    pDC->SelectObject(pOld);
    return TRUE;
}

// @0x40abed   Euclidean distance (the program's only sqrt call @0x40ac78)
float CNode::Distance(CNode other)
{
    CPoint p = other.GetPoint();
    float dx = (float)p.x - m_pt.x;
    float dy = (float)p.y - m_pt.y;
    return (float)sqrt(dx * dx + dy * dy);
}

// @0x40acc0   squared distance (used by 0x40bf9b, 0x40d63f - nearest-node / edge length compare)
float CNode::Distance2(CNode other)
{
    CPoint p = other.GetPoint();
    float dx = (float)p.x - m_pt.x;
    float dy = (float)p.y - m_pt.y;
    return dx * dx + dy * dy;
}
