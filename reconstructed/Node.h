// Node.h - reconstructed from Triang.exe (Triangulation Simulator v1.0, 1998)
// Reconstruction by disassembly; names are inferred, behaviour is faithful.
// Build: MSVC 4.x, MFC 4.0 (MFC40.DLL), unoptimised (/Od). Addresses are VAs in Triang.exe.
#pragma once
#include <afxwin.h>
#include <afxtempl.h>

/////////////////////////////////////////////////////////////////////////////
// CNode  (sizeof == 16, vtable @0x4109e8, CRuntimeClass @0x4130b8, schema 1)
//   +0x00 vptr
//   +0x04 CPoint m_pt      (x @+4, y @+8)  -- logical coordinates (y is negative in saved files)
//   +0x0C int    m_nIndex  -- position assigned by the owning CNodeArray::Add
class CNode : public CObject
{
    DECLARE_SERIAL(CNode)
public:
    CNode();                                   // @0x40a767 (inline, emitted in TriangDoc.obj)
    CNode(CPoint pt);                          // @0x40a7eb (unused)
    CNode(CPoint pt, int nIndex);              // @0x40a882 (unused)
    CNode(const CNode& n);                     // @0x40a918
    virtual ~CNode() {}                        // @0x40dd80

    const CNode& operator=(const CNode& n);    // @0x40a9b6
    void   SetIndex(int n)        { m_nIndex = n; }      // @0x40a9f0
    int    GetIndex() const       { return m_nIndex; }   // @0x40aa11
    void   SetPoint(int x, int y) { m_pt.x = x; m_pt.y = y; } // @0x40aa2d (takes CPoint by value)
    CPoint GetPoint() const       { return m_pt; }       // @0x40aa56

    BOOL  Draw(CDC* pDC, BYTE r, BYTE g, BYTE b);        // @0x40aa84  draws a 10x10 '+' marker
    float Distance(CNode other);                         // @0x40abed  Euclidean, float
    float DistanceSquared(CNode other);                  // @0x40acc0

    virtual void Serialize(CArchive& ar);                // @0x40ae8f  (NOTE: never actually called, see notes)

protected:
    CPoint m_pt;
    int    m_nIndex;
};

typedef CArray<CNode, CNode&> CNodeList;   // vtable @0x410a78, elem 16 bytes, Serialize @0x40e400

/////////////////////////////////////////////////////////////////////////////
// CVector  (sizeof == 12, vtable @0x410a00, plain CObject - no runtime class)
//   +0x04 int x, +0x08 int y
// Integer 2-D vector with orientation helpers.  Only the default ctor and
// Cross(a,b,c) are referenced by the program (from CCircle::Circumcircle).
class CVector : public CObject
{
public:
    CVector();                                 // @0x40af37  (0,0)
    CVector(CNode a, CNode b);                 // @0x40afbc  = a - b   (!)
    CVector(int x, int y);                     // @0x40b0af
    virtual ~CVector() {}                      // @0x40dca0

    void Set(CNode a, CNode b);                // @0x40b132  = b - a   (opposite of the ctor!)
    int  Cross(CVector v);                     // @0x40b1fa  x*v.y - y*v.x
    int  Dot(CNode a, CNode b, CNode c);       // @0x40b273  (b-a).(c-a)
    int  Cross2(CVector v);                    // @0x40b393  duplicate of Cross
    int  Cross(CNode a, CNode b, CNode c);     // @0x40b40c  (b-a)x(c-a): >0 CCW (y-up), 0 collinear
public:
    int x, y;
};

/////////////////////////////////////////////////////////////////////////////
// CNodeArray  (sizeof == 28, vtable @0x410a18, CRuntimeClass @0x4130d0, schema 1)
//   +0x00 vptr
//   +0x04 int       m_nCount  -- "next index" counter; NOT decremented on removal
//   +0x08 CNodeList m_Nodes   -- CArray<CNode,CNode&> (20 bytes)
class CNodeArray : public CObject
{
    DECLARE_SERIAL(CNodeArray)
public:
    CNodeArray();                              // @0x40b52c
    CNodeArray(const CNodeArray& a);           // @0x40b64c
    CNodeArray(CNode n);                       // @0x40b6f6
    virtual ~CNodeArray();                     // @0x40b5c0 (body) / @0x40dd40 (deleting)

    int   GetCount() const          { return m_nCount; }       // @0x40b7db
    void  SetCount(int n)           { m_nCount = n; }          // @0x40b7f7
    CNode GetAt(int i)              { return m_Nodes.GetAt(i); } // @0x40b818
    void  SetAt(int i, CNode n)     { m_Nodes.SetAt(i, n); }   // @0x40b88d
    int   GetSize()                 { return m_Nodes.GetSize(); } // @0x40b92c
    int   Find(CNode n);                                        // @0x40b94d  by coordinates, -1 if absent
    const CNodeArray& operator=(const CNodeArray& a);          // @0x40ba7e
    BOOL  IsEmpty()                 { return m_Nodes.GetSize() <= 0; } // @0x40bab4
    void  RemoveAll()               { m_Nodes.RemoveAll(); m_nCount = 0; } // @0x40bae9
    virtual void Add(CNode n);                                  // @0x40bb14  (vtable slot 5)
    void  RemoveAt(int i)           { m_Nodes.RemoveAt(i, 1); } // @0x40bbb3 (unused)
    void  RemoveDuplicates();                                   // @0x40bbdc  BUGGY, see notes
    int   CountOccurrences(CNode n);                            // @0x40bd5f
    CNode* FindClosestPair();                                   // @0x40be6f  (unused) BUGGY
    CPoint FindNearest(int x, int y);                           // @0x40c082
    BOOL  Draw(CDC* pDC, BYTE r, BYTE g, BYTE b);              // @0x40c1ba

    virtual void Serialize(CArchive& ar);                       // @0x40c3e8

protected:
    int       m_nCount;
    CNodeList m_Nodes;
};
