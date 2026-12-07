// Node.cpp - reconstructed from Triang.exe. See Node.h for layouts.
#include "stdafx.h"
#include <math.h>
#include "Node.h"

IMPLEMENT_SERIAL(CNode,      CObject, 1)   // CreateObject @0x40ad7c, RTC @0x4130b8
IMPLEMENT_SERIAL(CNodeArray, CObject, 1)   // CreateObject @0x40c2d5, RTC @0x4130d0

/////////////////////////////////////////////////////////////////////////////
// CNode

CNode::CNode() { m_nIndex = 0; }                           // @0x40a767  (m_pt left uninitialised)
CNode::CNode(CPoint pt) { m_nIndex = 0; m_pt = pt; }        // @0x40a7eb
CNode::CNode(CPoint pt, int n) { m_pt = pt; m_nIndex = n; } // @0x40a882
CNode::CNode(const CNode& n) { m_nIndex = n.m_nIndex; m_pt = n.m_pt; } // @0x40a918

const CNode& CNode::operator=(const CNode& n)               // @0x40a9b6
{
    m_nIndex = n.m_nIndex;
    m_pt = n.m_pt;
    return *this;
}

// @0x40aa84 - '+' marker of arm length 5, 2-pixel solid pen.
BOOL CNode::Draw(CDC* pDC, BYTE r, BYTE g, BYTE b)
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

float CNode::Distance(CNode other)                          // @0x40abed
{
    CPoint p = other.GetPoint();
    float dx = (float)p.x - m_pt.x;
    float dy = (float)p.y - m_pt.y;
    return (float)sqrt(dx * dx + dy * dy);   // the only sqrt() call in the program
}

float CNode::DistanceSquared(CNode other)                   // @0x40acc0
{
    CPoint p = other.GetPoint();
    float dx = (float)p.x - m_pt.x;
    float dy = (float)p.y - m_pt.y;
    return dy * dy + dx * dx;
}

// @0x40ae8f.  Writes/reads three WORDs.  The load path zero-extends
// ("and eax,0xffff"), so negative coordinates would come back as 65536+y.
// In practice this function is never reached: nodes are persisted through
// CArray<CNode>::Serialize, whose default SerializeElements does a raw
// ar.Write/ar.Read of the 16-byte objects (vptr included).
void CNode::Serialize(CArchive& ar)
{
    if (ar.IsStoring())
        ar << (WORD)m_nIndex << (WORD)m_pt.x << (WORD)m_pt.y;
    else
    {
        WORD w;
        ar >> w; m_nIndex = w;
        ar >> w; m_pt.x   = w;
        ar >> w; m_pt.y   = w;
    }
}

/////////////////////////////////////////////////////////////////////////////
// CVector (all inline in the original; only ctor + Cross(a,b,c) are used)

CVector::CVector() { y = 0; x = y; }                        // @0x40af37
CVector::CVector(CNode a, CNode b)                          // @0x40afbc
{ CPoint pa = a.GetPoint(), pb = b.GetPoint(); x = pa.x - pb.x; y = pa.y - pb.y; }
CVector::CVector(int nx, int ny) { x = nx; y = ny; }        // @0x40b0af
void CVector::Set(CNode a, CNode b)                         // @0x40b132
{ CPoint pa = a.GetPoint(), pb = b.GetPoint(); x = pb.x - pa.x; y = pb.y - pa.y; }
int CVector::Cross(CVector v)  { return x * v.y - y * v.x; } // @0x40b1fa
int CVector::Cross2(CVector v) { return x * v.y - y * v.x; } // @0x40b393
int CVector::Dot(CNode a, CNode b, CNode c)                 // @0x40b273
{
    CPoint pa = a.GetPoint(), pb = b.GetPoint(), pc = c.GetPoint();
    return (pc.x - pa.x) * (pb.x - pa.x) + (pc.y - pa.y) * (pb.y - pa.y);
}
int CVector::Cross(CNode a, CNode b, CNode c)               // @0x40b40c
{
    CPoint pa = a.GetPoint(), pb = b.GetPoint(), pc = c.GetPoint();
    return (pc.y - pa.y) * (pb.x - pa.x) - (pb.y - pa.y) * (pc.x - pa.x);
}

/////////////////////////////////////////////////////////////////////////////
// CNodeArray

CNodeArray::CNodeArray() { m_nCount = 0; }                  // @0x40b52c
CNodeArray::~CNodeArray() { m_Nodes.RemoveAll(); }          // @0x40b5c0
CNodeArray::CNodeArray(const CNodeArray& a)                 // @0x40b64c
{ m_nCount = a.m_nCount; m_Nodes.Copy(a.m_Nodes); }
CNodeArray::CNodeArray(CNode n)                             // @0x40b6f6
{ m_nCount = 0; n.SetIndex(m_nCount); m_Nodes.Add(n); m_nCount++; }

const CNodeArray& CNodeArray::operator=(const CNodeArray& a) // @0x40ba7e
{ m_nCount = a.m_nCount; m_Nodes.Copy(a.m_Nodes); return *this; }

// @0x40bb14 (virtual).  Overwrites the node's index with this array's counter,
// so a node copied into a CLink loses its identity in the document's master array.
void CNodeArray::Add(CNode n)
{
    n.SetIndex(m_nCount);
    m_Nodes.Add(n);
    m_nCount++;
}

int CNodeArray::Find(CNode n)                               // @0x40b94d
{
    CNode tmp;
    CPoint pt = n.GetPoint();
    for (int i = 0; i < m_Nodes.GetSize(); i++)
    {
        tmp = m_Nodes[i];
        if (tmp.GetPoint() == pt)
            return i;
    }
    return -1;
}

int CNodeArray::CountOccurrences(CNode n)                   // @0x40bd5f
{
    CNode tmp;
    CPoint pt = n.GetPoint();
    int count = 0;
    for (int i = 0; i < m_Nodes.GetSize(); i++)
    {
        tmp = m_Nodes[i];
        if (tmp.GetPoint() == pt)
            count++;
    }
    return count;
}

// @0x40bbdc - faithful reproduction, INCLUDING ITS BUGS (see notes/A_datamodel.md):
//  * the inner search starts at j = 0, so it removes the node at i itself;
//  * after a removal 'pt' is re-read from m_Nodes[i], which is now a different
//    node, so with >= 3 copies an unrelated node gets deleted;
//  * the inner loop bound is j <= GetSize() (off by one).
void CNodeArray::RemoveDuplicates()
{
    CNode tmp;
    CPoint pt;
    int count = 0;
    for (int i = 0; i < m_Nodes.GetSize(); i++)
    {
        count = CountOccurrences(m_Nodes[i]);
        while (count >= 2)
        {
            pt = m_Nodes[i].GetPoint();
            for (int j = 0; j <= m_Nodes.GetSize(); j++)     // BUG: <=
            {
                tmp = m_Nodes[j];
                if (tmp.GetPoint() == pt)
                {
                    m_Nodes.RemoveAt(j, 1);                    // NB: m_nCount not adjusted
                    count--;
                    break;
                }
            }
        }
    }
}

// @0x40be6f - unused.  Brute-force closest pair; returns new CNode[2] (caller must delete[]).
// BUG: best is initialised to 32768.0f but compared with SQUARED distances,
// so pairs farther apart than ~181 units are never found.
CNode* CNodeArray::FindClosestPair()
{
    CNode a, b;
    CNodeList unused;
    float best = 32768.0f;
    CNode* pPair = new CNode[2];
    int n = m_Nodes.GetSize();
    for (int i = 0; i < n - 1; i++)
        for (int j = i + 1; j < n; j++)
        {
            float d = m_Nodes[i].DistanceSquared(m_Nodes[j]);
            if (d < best) { a = m_Nodes[i]; b = m_Nodes[j]; best = d; }
        }
    pPair[0] = a;
    pPair[1] = b;
    return pPair;
}

// @0x40c082 - used by the view to snap a click to the nearest node.
// Returns an uninitialised CPoint if the array is empty (or nothing < 32768 away).
CPoint CNodeArray::FindNearest(int x, int y)
{
    CNode probe;
    CPoint best;                 // not initialised
    probe.SetPoint(x, y);
    float bestDist = 32768.0f;
    int n = m_Nodes.GetSize();
    for (int i = 0; i < n; i++)
    {
        float d = m_Nodes[i].Distance(probe);
        if (d < bestDist) { best = m_Nodes[i].GetPoint(); bestDist = d; }
    }
    return best;
}

// @0x40c1ba.  The colour arguments only affect a pen that every node
// immediately replaces with its own black pen, so nodes are always black.
BOOL CNodeArray::Draw(CDC* pDC, BYTE r, BYTE g, BYTE b)
{
    CPen pen;
    if (!pen.CreatePen(PS_SOLID, 2, RGB(r, g, b)))
        return FALSE;
    CPen* pOld = pDC->SelectObject(&pen);
    for (int i = 0; i < m_Nodes.GetSize(); i++)
        m_Nodes[i].Draw(pDC, 0, 0, 0);
    pDC->SelectObject(pOld);
    return TRUE;
}

// @0x40c3e8.  m_nCount as a WORD, then the CArray (WriteCount + raw element bytes).
void CNodeArray::Serialize(CArchive& ar)
{
    if (ar.IsStoring())
    {
        ar << (WORD)m_nCount;
        m_Nodes.Serialize(ar);
    }
    else
    {
        WORD w;
        ar >> w; m_nCount = w;
        m_Nodes.Serialize(ar);
    }
}

// CArray<CNode,CNode&>::Serialize @0x40e400 is the stock MFC template:
//   CObject::Serialize(ar); IsStoring ? ar.WriteCount(m_nSize) : SetSize(ar.ReadCount());
//   SerializeElements(ar, m_pData, m_nSize)   // default = ar.Write/Read(p, n*16)  @0x40eca0
// i.e. each CNode is dumped raw, including its vtable pointer (0x004109e8).
