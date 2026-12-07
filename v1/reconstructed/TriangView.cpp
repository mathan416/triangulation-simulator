// TriangView.cpp : implementation of the CTriangView class
// Reconstructed from Triang.exe. Addresses in "// @0x..." comments.
//
// Names of CTriangDoc members are inferred (see notes/D_ui.md for the offset table);
// the doc itself is reconstructed separately in TriangDoc.cpp.
//
// Colour convention: CNode::Draw / CNodeArray::Draw / CLink::Draw take (pDC, r, g, b)
// and build RGB(r,g,b) internally (verified @0x40aab4, @0x40c8a7).

#include "stdafx.h"
#include "Triang.h"
#include "TriangDoc.h"
#include "TriangView.h"
#include "Node.h"
#include "Link.h"

IMPLEMENT_DYNCREATE(CTriangView, CScrollView)

BEGIN_MESSAGE_MAP(CTriangView, CScrollView)
    ON_WM_LBUTTONDOWN()     // 0x201 -> @0x4021b5
    ON_WM_RBUTTONDOWN()     // 0x204 -> @0x40256f
    ON_WM_LBUTTONUP()       // 0x202 -> @0x4026c0
    ON_WM_RBUTTONUP()       // 0x205 -> @0x402cfc
    ON_WM_MOUSEMOVE()       // 0x200 -> @0x402fb9
    // Standard printing commands
    ON_COMMAND(ID_FILE_PRINT, CScrollView::OnFilePrint)
    ON_COMMAND(ID_FILE_PRINT_DIRECT, CScrollView::OnFilePrint)
    ON_COMMAND(ID_FILE_PRINT_PREVIEW, CScrollView::OnFilePrintPreview)
END_MESSAGE_MAP()

// @0x401bcf
CTriangView::CTriangView()
{
    // only m_ptLast is "constructed" (CPoint() leaves it uninitialised);
    // m_pNewNode / m_pStartNode / m_pNewLink are NOT initialised either.
}

// @0x401c49
CTriangView::~CTriangView()
{
}

// @0x401cb1
BOOL CTriangView::PreCreateWindow(CREATESTRUCT& cs)
{
    return CScrollView::PreCreateWindow(cs);
}

/////////////////////////////////////////////////////////////////////////////
// drawing

// @0x401cd5
void CTriangView::OnDraw(CDC* pDC)
{
    CNodeArray unusedArray;          // locals present in the binary but never used
    CNode      unusedA, unusedB;
    CTriangDoc* pDoc = GetDocument();
    CPoint pt, ptNext;

    // 1. all points, black
    pDoc->m_nodes.Draw(pDC, 0, 0, 0);

    // 2. triangulation edges, red
    int nLinks = pDoc->m_links.GetSize();
    for (int i = 0; i < pDoc->m_links.GetSize(); i++)
        pDoc->m_links[i].Draw(pDC, 255, 0, 0);

    // 3. constrained edges, green
    POSITION pos = pDoc->m_constrainedLinks.GetHeadPosition();
    while (pos != NULL)
    {
        CConstrainedLink* pLink = (CConstrainedLink*)pDoc->m_constrainedLinks.GetNext(pos);
        pLink->Draw(pDC, 0, 255, 0);
    }

    // 4. shortest path (only in Shortest-Path mode)
    if (!pDoc->m_bTriangulateMode && pDoc->m_path.GetSize() > 1)
    {
        int i;
        for (i = 1; i < pDoc->m_path.GetSize() - 1; i++)
            pDoc->m_path.GetAt(i).Draw(pDC, 0, 0, 255);                 // interior: blue
        pDoc->m_path.GetAt(0).Draw(pDC, 255, 0, 255);                   // start: magenta
        pDoc->m_path.GetAt(pDoc->m_path.GetSize() - 1).Draw(pDC, 255, 0, 255); // end: magenta

        CPen pen;
        pen.CreatePen(PS_SOLID, 1, RGB(0, 0, 255));
        CPen* pOldPen = pDC->SelectObject(&pen);

        pt = pDoc->m_path.GetAt(0).GetPoint();
        pDC->MoveTo(pt);
        for (i = 1; i < pDoc->m_path.GetSize(); i++)
        {
            ptNext = pDoc->m_path.GetAt(i).GetPoint();
            pDC->LineTo(ptNext);
            pt = ptNext;
            pDC->MoveTo(pt);
        }
        ptNext = pDoc->m_path.GetAt(0).GetPoint();
        pDC->LineTo(ptNext);          // BUG: closes the polyline back to the start node
                                      // (draws an extra straight segment end->start)
        pDC->SelectObject(pOldPen);
    }
}

/////////////////////////////////////////////////////////////////////////////
// printing (straight from the MFC "Scribble" tutorial)

// @0x402147
BOOL CTriangView::OnPreparePrinting(CPrintInfo* pInfo)
{
    pInfo->SetMaxPage(1);
    BOOL bRet = DoPreparePrinting(pInfo);
    pInfo->m_nNumPreviewPages = 1;
    return bRet;
}

// @0x402185
void CTriangView::OnBeginPrinting(CDC* /*pDC*/, CPrintInfo* /*pInfo*/) {}

// @0x40219d
void CTriangView::OnEndPrinting(CDC* /*pDC*/, CPrintInfo* /*pInfo*/) {}

// @0x402bb6
void CTriangView::OnPrint(CDC* pDC, CPrintInfo* pInfo)
{
    CString strHeader = GetDocument()->GetTitle();
    PrintPageHeader(pDC, pInfo, strHeader);
    // the page header has shifted pInfo->m_rectDraw.top
    pDC->SetWindowOrg(pInfo->m_rectDraw.left, -pInfo->m_rectDraw.top);
    OnDraw(pDC);
}

// @0x402c81
void CTriangView::PrintPageHeader(CDC* pDC, CPrintInfo* pInfo, CString& strHeader)
{
    pDC->SetTextAlign(TA_LEFT);
    pDC->TextOut(0, -25, strHeader);

    TEXTMETRIC textMetric;
    pDC->GetTextMetrics(&textMetric);
    int y = -35 - textMetric.tmHeight;
    pDC->MoveTo(0, y);
    pDC->LineTo(pInfo->m_rectDraw.right, y);

    y -= 25;
    pInfo->m_rectDraw.top += y;
}

/////////////////////////////////////////////////////////////////////////////
// initial update / update

// @0x402b68
void CTriangView::OnInitialUpdate()
{
    CScrollView::OnInitialUpdate();
    // MM_LOENGLISH (=4): 0.01", y axis up. Document size defaults to 800 x 900 (8" x 9").
    SetScrollSizes(MM_LOENGLISH, GetDocument()->GetDocSize());
}

// @0x402b46
void CTriangView::OnUpdate(CView* /*pSender*/, LPARAM /*lHint*/, CObject* /*pHint*/)
{
    Invalidate(TRUE);
}

/////////////////////////////////////////////////////////////////////////////
// helpers (inlined in the original as copy-pasted code)

static void DrawCross(CDC& dc, CPoint p)        // the "+" marker, arms of 5 logical units
{
    dc.MoveTo(p.x, p.y);  dc.LineTo(p.x + 5, p.y);  dc.LineTo(p.x - 5, p.y);
    dc.MoveTo(p.x, p.y);  dc.LineTo(p.x, p.y + 5);  dc.LineTo(p.x, p.y - 5);
}

/////////////////////////////////////////////////////////////////////////////
// mouse handling
//
// Triangulate mode (doc->m_bTriangulateMode == 1, default, F11):
//   left click            -> add a point at the cursor
//   right click           -> add a point at the cursor AND a constrained edge from the
//                            previously placed point (m_ptLast) to it (polyline drawing)
// Shortest-path mode (m_bTriangulateMode == 0, F10):
//   left drag             -> press near node A, drag (rubber band snaps to nearest node),
//                            release on node B -> all-pairs shortest paths are computed,
//                            path drawn, "Distances" dialog shows straight vs. edge length.

// @0x4021b5
void CTriangView::OnLButtonDown(UINT nFlags, CPoint point)
{
    CClientDC dc(this);
    OnPrepareDC(&dc);
    dc.DPtoLP(&point);

    CPoint pt;
    CNode  unused;
    CTriangDoc* pDoc = GetDocument();
    CPen* pOldPen = dc.SelectObject(pDoc->GetCurrentPen());   // black, width 2
    CPen penErase, penSnap;

    // BUG (leak): a heap CNode is allocated on EVERY left press, in both modes,
    // and is never deleted (LButtonUp only adds a *copy* of it to the array).
    // NewNode() also calls SetModifiedFlag(), so merely measuring a path marks
    // the document dirty.
    m_pNewNode = pDoc->NewNode();

    if (!pDoc->m_bTriangulateMode)
    {
        // "erase" the previous rubber-band line with a red pen (not XOR -> it just
        // overdraws in red) and re-mark the previous start node.
        pt = pDoc->m_startNode.GetPoint();
        if (!penErase.CreatePen(PS_SOLID, 1, RGB(255, 0, 0)))
            return;
        pOldPen = dc.SelectObject(&penErase);
        dc.MoveTo(pt);
        dc.LineTo(m_ptLast);
        dc.SelectObject(pOldPen);

        pt = pDoc->m_startNode.GetPoint();
        DrawCross(dc, pt);

        if (!penSnap.CreatePen(PS_SOLID, 2, RGB(0, 0, 255)))
            return;
        pOldPen = dc.SelectObject(&penSnap);

        // snap the press to the nearest existing node -> path start
        // BUG: with zero nodes NearestPoint() returns an uninitialised CPoint.
        pt = pDoc->m_nodes.NearestPoint(point);
        pDoc->m_startNode.SetPoint(pt.x, pt.y);
        DrawCross(dc, pt);

        // BUG: stores the RAW click, not the snapped node. If the user releases
        // without moving the mouse, OnLButtonUp uses this raw point as the END node
        // (see notes, bug D1). Should be: m_ptLast = pt;
        m_ptLast = point;
        // NOTE: pOldPen (penSnap) is never re-selected before penSnap is destroyed.
    }

    SetCapture();
    return;
    // dead code present in binary @0x402515:
    // CScrollView::OnLButtonDown(nFlags, point);
}

// @0x40256f
void CTriangView::OnRButtonDown(UINT nFlags, CPoint point)
{
    CClientDC dc(this);
    OnPrepareDC(&dc);
    dc.DPtoLP(&point);                 // converted but never used

    CTriangDoc* pDoc = GetDocument();
    if (pDoc->m_bTriangulateMode)
    {
        // start of the constrained edge = last placed point (NOT the right-click point)
        // BUG: m_ptLast is uninitialised if no point has been placed in this view yet,
        //      and is overwritten with "nearest node" positions in Shortest-Path mode.
        m_pStartNode = pDoc->NewNode();
        m_pStartNode->SetPoint(m_ptLast.x, m_ptLast.y);

        m_pNewNode = pDoc->NewNode();
        SetCapture();

        m_pNewLink = pDoc->NewConstrainedLink();
        m_pNewLink->AddNode(CNode(*m_pStartNode));     // virtual slot 5 (+0x14)
        // m_pStartNode itself is leaked.
    }
    return;
    // dead: CScrollView::OnRButtonDown(nFlags, point);
}

// @0x4026c0
void CTriangView::OnLButtonUp(UINT nFlags, CPoint point)
{
    if (GetCapture() != this)
        return;

    CTriangDoc* pDoc = GetDocument();
    CClientDC dc(this);
    OnPrepareDC(&dc);
    dc.DPtoLP(&point);

    CPoint ptUnused, ptStart, ptEnd;
    CNode  unused;
    CPen*  pOldPen = dc.SelectObject(pDoc->GetCurrentPen());
    CPen   pen;

    if (pDoc->m_bTriangulateMode)
    {
        // ---- place a point ----
        m_pNewNode->SetPoint(point.x, point.y);
        pDoc->m_startNode.SetPoint(point.x, point.y);
        pDoc->m_nodes.Add(CNode(*m_pNewNode));        // virtual slot 5 (+0x14) of CNodeArray
        // NOTE: no duplicate check here (double-click on same spot = coincident points)
        // NOTE: the triangulation is NOT recomputed; existing red edges go stale until
        //       Tools > Triangulate Points... is run again.

        DrawCross(dc, point);
        m_ptLast = point;
        dc.SelectObject(pOldPen);

        // pSender == this -> THIS view is not invalidated, only other windows on the doc
        pDoc->UpdateAllViews(this, 0L, m_pNewNode);
        ReleaseCapture();
    }
    else if (!pDoc->m_bTriangulateMode)
    {
        // ---- finish a shortest-path query ----
        pDoc->m_endNode.SetPoint(m_ptLast.x, m_ptLast.y);   // last snapped node (see D1)

        if (!pen.CreatePen(PS_SOLID, 1, RGB(0, 0, 255)))
            return;                                         // BUG: capture not released
        pOldPen = dc.SelectObject(&pen);

        ptStart = pDoc->m_startNode.GetPoint();
        DrawCross(dc, ptStart);
        ptEnd = pDoc->m_endNode.GetPoint();
        DrawCross(dc, ptEnd);
        dc.MoveTo(ptStart);
        dc.LineTo(ptEnd);
        dc.SelectObject(pOldPen);

        pDoc->UpdateAllViews(this, 0L, m_pNewNode);
        ReleaseCapture();

        pDoc->ComputeShortestPaths();               // @0x406c0b  (all-pairs, n x n matrices)
        pDoc->BuildPath(ptStart, ptEnd);            // @0x407610  (looks nodes up by exact CPoint ==)
        pDoc->ShowDistances();                      // @0x407953  (CDistanceDlg, UpdateAllViews(NULL))
    }
    return;
    // dead: CScrollView::OnLButtonUp(nFlags, point);
}

// @0x402cfc
void CTriangView::OnRButtonUp(UINT nFlags, CPoint point)
{
    if (GetCapture() != this)
        return;

    CTriangDoc* pDoc = GetDocument();
    CClientDC dc(this);
    OnPrepareDC(&dc);
    dc.DPtoLP(&point);

    if (pDoc->m_bTriangulateMode)
    {
        CPen* pOldPen = dc.SelectObject(pDoc->GetCurrentPen());

        // end point of the constrained edge becomes a new node
        m_pNewNode->SetPoint(point.x, point.y);
        pDoc->m_nodes.Add(CNode(*m_pNewNode));
        m_pNewLink->AddNode(CNode(*m_pNewNode));
        pDoc->m_constrainedLinks.AddTail(m_pNewLink);

        CPen pen;
        if (!pen.CreatePen(PS_SOLID, 1, RGB(0, 255, 0)))
            return;                                     // BUG: capture not released, link leaked
        pOldPen = dc.SelectObject(&pen);
        dc.MoveTo(m_ptLast);
        dc.LineTo(point);
        dc.SelectObject(pOldPen);

        DrawCross(dc, point);
        dc.SelectObject(pOldPen);

        pDoc->UpdateAllViews(this, 0L, m_pNewNode);
        ReleaseCapture();
        m_ptLast = point;
    }
    // BUG: if the mode was switched (F10) while the right button was held,
    //      ReleaseCapture() is never called here.
    return;
    // dead: CScrollView::OnRButtonUp(nFlags, point);
}

// @0x402fb9
void CTriangView::OnMouseMove(UINT nFlags, CPoint point)
{
    if (GetCapture() != this)
        return;

    CTriangDoc* pDoc = GetDocument();
    CPoint ptStart, ptNearest, ptUnused;

    if (!pDoc->m_bTriangulateMode)
    {
        CClientDC dc(this);
        OnPrepareDC(&dc);
        dc.DPtoLP(&point);
        CPen* pOldPen = dc.SelectObject(pDoc->GetCurrentPen());
        CPen penOld, penNew;

        ptStart   = pDoc->m_startNode.GetPoint();
        ptNearest = pDoc->m_nodes.NearestPoint(point);

        if (!(m_ptLast == ptNearest))
        {
            // "erase" previous rubber band: olive pen, NOT R2_NOTXORPEN -> leaves trails
            if (!penOld.CreatePen(PS_SOLID, 1, RGB(0x7D, 0x7D, 0)))
                return;
            pOldPen = dc.SelectObject(&penOld);
            dc.MoveTo(ptStart);
            dc.LineTo(m_ptLast);

            m_ptLast = ptNearest;
            pDoc->m_endNode.SetPoint(ptNearest.x, ptNearest.y);
            dc.SelectObject(pOldPen);

            // new rubber band to the snapped node: blue, width 2
            if (!penNew.CreatePen(PS_SOLID, 2, RGB(0, 0, 255)))
                return;
            pOldPen = dc.SelectObject(&penNew);
            dc.MoveTo(ptStart);
            dc.LineTo(ptNearest);
            // pOldPen not restored before penNew is destroyed
        }
        return;
    }
    CScrollView::OnMouseMove(nFlags, point);
}
