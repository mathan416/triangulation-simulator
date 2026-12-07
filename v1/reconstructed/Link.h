// Link.h - reconstructed from Triang.exe.  Edges, constrained edges and circumcircles.
#pragma once
#include "Node.h"

/////////////////////////////////////////////////////////////////////////////
// CLink - an edge: a CNodeArray holding (at most) two endpoint copies.
// sizeof == 32, vtable @0x410a30, CRuntimeClass @0x4130e8, schema 1
//   +0x00..+0x1B  CNodeArray base (m_nCount @+4, m_Nodes @+8)
//   +0x1C float   m_fLength   -- Euclidean length, cached when the 2nd node is added
class CLink : public CNodeArray
{
    DECLARE_SERIAL(CLink)
public:
    CLink();                                   // @0x40c464
    CLink(CNode a, CNode b);                   // @0x40c550  BUG: does not add a,b (only used by unused CConstrainedLink ctor)
    CLink(CNode a);                            // @0x40c61e
    CLink(const CLink& l);                     // @0x40c6c8
    virtual ~CLink();                          // @0x40c4dd (body) / @0x40ddf0 (deleting)

    const CLink& operator=(const CLink& l);    // @0x40c835
    virtual void Add(CNode n);                 // @0x40c749  ignores a 3rd node silently
    BOOL  Draw(CDC* pDC, BYTE r, BYTE g, BYTE b); // @0x40c877 1-px line + endpoint markers
    float GetLength() const { return m_fLength; }

    virtual void Serialize(CArchive& ar);      // @0x40cac3

protected:
    float m_fLength;
};

typedef CArray<CLink, CLink&> CLinkList;   // vtable @0x410a90, elem 32 bytes
                                            // ctor @0x40e480, dtor @0x40e6a0, Add @0x40e570,
                                            // RemoveAt @0x40e610, GetUpperBound @0x40e520,
                                            // RemoveAll @0x40e540, Serialize @0x40e750 (raw - never called)

/////////////////////////////////////////////////////////////////////////////
// CConstrainedLink - a user-fixed edge for the "Constricted" (constrained) variants.
// sizeof == 48, vtable @0x410a48, CRuntimeClass @0x413100, schema 1
//   +0x00..+0x1F  CLink base
//   +0x20 CRect   m_rcBounds  -- normalised bounding box of the two endpoints
//                                (written, serialised, but never read by the program)
class CConstrainedLink : public CLink
{
    DECLARE_SERIAL(CConstrainedLink)
public:
    CConstrainedLink();                        // @0x40cb7d  (the only ctor the program uses: new at @0x409e95)
    CConstrainedLink(CNode a, CNode b);        // @0x40cbf7  unused; inherits CLink(a,b) bug
    CConstrainedLink(CNode a);                 // @0x40cd35  unused
    CConstrainedLink(const CConstrainedLink&); // @0x40cdea  unused
    virtual ~CConstrainedLink() {}             // @0x40de50

    const CConstrainedLink& operator=(const CConstrainedLink& l); // @0x40d064 (does not copy rect)
    CPoint GetBottomRight() { return m_rcBounds.BottomRight(); }  // @0x40d0a6 unused
    CPoint GetTopLeft()     { return m_rcBounds.TopLeft(); }      // @0x40d0d9 unused
    virtual void Add(CNode n);                 // @0x40ce8c
    virtual void Serialize(CArchive& ar);      // @0x40d7e9

protected:
    CRect m_rcBounds;
};

/////////////////////////////////////////////////////////////////////////////
// CCircle - circumcircle used by the Delaunay code (no runtime class)
// sizeof == 32, vtable @0x410a60
//   +0x04 CNode  m_Center (16 bytes)
//   +0x18 double m_dRadius
class CCircle : public CObject
{
public:
    CCircle();                                 // @0x40d10c  (centre uninitialised, radius 0)
    CCircle(CNode center, double r);           // @0x40d1a7
    virtual ~CCircle() {}                      // @0x40df70

    CNode  GetCenter() { return m_Center; }    // @0x40d267
    double GetRadius() { return m_dRadius; }   // @0x40d2d8
    void   Set(CNode center, double r);        // @0x40d2f4
    void   Circumcircle(CNode a, CNode b, CNode c); // @0x40d36e  int arithmetic - BUGGY
    BOOL   IsInside(CNode p);                  // @0x40d5f7  strict: r^2 > |p-c|^2

protected:
    CNode  m_Center;
    double m_dRadius;
};
