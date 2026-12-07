// Link.cpp - reconstructed from Triang.exe. See Link.h for layouts.
#include "stdafx.h"
#include "Link.h"

IMPLEMENT_SERIAL(CLink,            CNodeArray, 1)  // CreateObject @0x40c9b0, RTC @0x4130e8
IMPLEMENT_SERIAL(CConstrainedLink, CLink,      1)  // CreateObject @0x40d6d6, RTC @0x413100

/////////////////////////////////////////////////////////////////////////////
// CLink

CLink::CLink() { m_fLength = 0; }                           // @0x40c464
CLink::~CLink() { m_Nodes.RemoveAll(); }                    // @0x40c4dd

// @0x40c550.  BUG (latent): the endpoints are measured but never stored,
// so the resulting link has GetSize()==0 and GetAt(0/1) is out of bounds.
CLink::CLink(CNode a, CNode b)
{
    m_fLength = a.Distance(b);
}

CLink::CLink(CNode a) : CNodeArray(a) {}                    // @0x40c61e  (m_fLength left uninitialised)
CLink::CLink(const CLink& l) : CNodeArray(l) { m_fLength = l.m_fLength; } // @0x40c6c8

const CLink& CLink::operator=(const CLink& l)               // @0x40c835
{
    m_nCount = l.m_nCount;
    m_Nodes.Copy(l.m_Nodes);
    m_fLength = l.m_fLength;
    return *this;
}

// @0x40c749 (virtual).  Only the first two nodes are accepted; extra calls are no-ops.
void CLink::Add(CNode n)
{
    if (m_Nodes.GetSize() < 2)
    {
        CNodeArray::Add(n);           // also renumbers n to 0 / 1
        if (m_Nodes.GetSize() == 2)
            m_fLength = n.Distance(m_Nodes[0]);
    }
}

// @0x40c877 - 1-px line in the requested colour, endpoints drawn as black '+'.
BOOL CLink::Draw(CDC* pDC, BYTE r, BYTE g, BYTE b)
{
    CPen pen;
    if (!pen.CreatePen(PS_SOLID, 1, RGB(r, g, b)))
        return FALSE;
    CPen* pOld = pDC->SelectObject(&pen);
    CNodeArray::Draw(pDC, 0, 0, 0);   // NB: this selects/deselects its own pens
    CPoint p0 = m_Nodes[0].GetPoint();
    CPoint p1 = m_Nodes[1].GetPoint();
    pDC->MoveTo(p0);
    pDC->LineTo(p1);
    pDC->SelectObject(pOld);
    return TRUE;
}

// @0x40cac3.  Same bytes as CNodeArray; length recomputed on load.
void CLink::Serialize(CArchive& ar)
{
    if (ar.IsStoring())
        CNodeArray::Serialize(ar);
    else
    {
        CNodeArray::Serialize(ar);
        m_fLength = m_Nodes[0].Distance(m_Nodes[1]);
    }
}

/////////////////////////////////////////////////////////////////////////////
// CConstrainedLink

CConstrainedLink::CConstrainedLink() {}                     // @0x40cb7d (m_rcBounds uninitialised)

CConstrainedLink::CConstrainedLink(CNode a, CNode b)        // @0x40cbf7 (unused)
    : CLink(a, b)
{
    m_rcBounds.SetRect(a.GetPoint().x, a.GetPoint().y, b.GetPoint().x, b.GetPoint().y);
    m_rcBounds.NormalizeRect();
}

CConstrainedLink::CConstrainedLink(CNode a) : CLink(a) {}   // @0x40cd35 (unused)

CConstrainedLink::CConstrainedLink(const CConstrainedLink& l) // @0x40cdea (unused)
    : CLink(l)
{
    m_rcBounds = l.m_rcBounds;
}

// @0x40d064 - copies count, nodes and length but NOT m_rcBounds.
const CConstrainedLink& CConstrainedLink::operator=(const CConstrainedLink& l)
{
    m_nCount = l.m_nCount;
    m_Nodes.Copy(l.m_Nodes);
    m_fLength = l.m_fLength;
    return *this;
}

// @0x40ce8c (virtual)
void CConstrainedLink::Add(CNode n)
{
    if (m_Nodes.GetSize() < 2)
        CLink::Add(n);
    if (m_Nodes.GetSize() == 2)
    {
        CPoint p0 = m_Nodes.GetAt(0).GetPoint();
        CPoint p1 = m_Nodes.GetAt(1).GetPoint();
        m_rcBounds.SetRect(p0.x, p0.y, p1.x, p1.y);
        m_rcBounds.NormalizeRect();
        m_fLength = n.Distance(m_Nodes[0]);   // recomputed (redundant with CLink::Add)
    }
}

// @0x40d7e9.  Rect written as 4 WORDs (left, top, right, bottom) then CLink data.
// BUG (latent): load zero-extends, so negative y (normal in this program's
// mapping mode) comes back as 65536+y.  Harmless only because m_rcBounds is never read.
void CConstrainedLink::Serialize(CArchive& ar)
{
    if (ar.IsStoring())
    {
        CPoint tl = m_rcBounds.TopLeft();
        CPoint br = m_rcBounds.BottomRight();
        ar << (WORD)tl.x << (WORD)tl.y << (WORD)br.x << (WORD)br.y;
        CLink::Serialize(ar);
    }
    else
    {
        WORD w;
        ar >> w; m_rcBounds.left   = w;
        ar >> w; m_rcBounds.top    = w;
        ar >> w; m_rcBounds.right  = w;
        ar >> w; m_rcBounds.bottom = w;
        CLink::Serialize(ar);
    }
}

/////////////////////////////////////////////////////////////////////////////
// CCircle

CCircle::CCircle() { m_dRadius = 0.0; }                     // @0x40d10c
CCircle::CCircle(CNode c, double r) { m_Center = c; m_dRadius = r; } // @0x40d1a7
void CCircle::Set(CNode c, double r) { m_Center = c; m_dRadius = r; } // @0x40d2f4

// @0x40d36e - circumcircle of a,b,c, faithful to the original:
//  * all products are 32-bit int -> overflow once coordinates reach ~1300-1600
//    logical units (|p|^2 * dy exceeds 2^31);
//  * centre is truncated by integer division (error up to 1 unit per axis);
//  * if a,b,c are collinear the centre is NOT updated but the radius still is
//    (distance from the stale/uninitialised centre to a).
void CCircle::Circumcircle(CNode a, CNode b, CNode c)
{
    CVector v;
    int cross = v.Cross(a, b, c);           // (b-a) x (c-a)
    CPoint pa = a.GetPoint(), pb = b.GetPoint(), pc = c.GetPoint();
    if ((double)cross != 0.0)
    {
        int Da = pa.y * pa.y + pa.x * pa.x;
        int Db = pb.y * pb.y + pb.x * pb.x;
        int Dc = pc.y * pc.y + pc.x * pc.x;
        int cx = ((pb.y - pc.y) * Da + (pc.y - pa.y) * Db + (pa.y - pb.y) * Dc) / (2 * cross);
        int cy = ((pc.x - pb.x) * Da + (pa.x - pc.x) * Db + (pb.x - pa.x) * Dc) / (2 * cross);
        m_Center.SetPoint(cx, cy);
    }
    m_dRadius = m_Center.Distance(a);
}

// @0x40d5f7 - strictly inside (points on the circle count as outside).
BOOL CCircle::IsInside(CNode p)
{
    float d2 = m_Center.DistanceSquared(p);
    return (m_dRadius * m_dRadius > d2) ? TRUE : FALSE;
}
