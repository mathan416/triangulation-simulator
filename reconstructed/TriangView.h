// TriangView.h : interface of the CTriangView class
// Reconstructed from Triang.exe (1998, MSVC 4.x / MFC 4.0, unoptimised build).
// Layout derived from disassembly; sizeof(CTriangView) == 0x84 (RTC @0x413078).
//
// Base class is CScrollView: OnInitialUpdate calls SetScrollSizes(MM_LOENGLISH, ...)
// (mapping mode 4) -> logical units are 0.01 inch and +y points UP, so every point
// placed inside the client area has a NEGATIVE y coordinate. That is why saved
// documents (e.g. "Triang1") contain y values like -191, -462 ...

#pragma once

class CTriangDoc;
class CNode;
class CConstrainedLink;

class CTriangView : public CScrollView
{
protected: // create from serialization only
    CTriangView();                                  // @0x401bcf
    DECLARE_DYNCREATE(CTriangView)                  // CreateObject @0x401ab0

// Attributes
public:
    CTriangDoc* GetDocument();                      // @0x4032f0 (inline: m_pDocument)

    // ---- members (offsets in object) ----
    CNode*            m_pNewNode;    // +0x70  node being placed (from CTriangDoc::NewNode)
    CNode*            m_pStartNode;  // +0x74  start of a constrained edge (right-drag)
    CConstrainedLink* m_pNewLink;    // +0x78  constrained edge being built
    CPoint            m_ptLast;      // +0x7c  last point placed / last snapped node.
                                     //        NOTE: CPoint() does not initialise -> garbage
                                     //        until the first left/right button-up.

// Overrides
public:
    virtual void OnDraw(CDC* pDC);                                  // @0x401cd5 (vtbl slot 61)
    virtual BOOL PreCreateWindow(CREATESTRUCT& cs);                 // @0x401cb1
protected:
    virtual void OnInitialUpdate();                                 // @0x402b68
    virtual void OnUpdate(CView* pSender, LPARAM lHint, CObject* pHint); // @0x402b46
    virtual BOOL OnPreparePrinting(CPrintInfo* pInfo);              // @0x402147
    virtual void OnBeginPrinting(CDC* pDC, CPrintInfo* pInfo);      // @0x402185 (empty)
    virtual void OnEndPrinting(CDC* pDC, CPrintInfo* pInfo);        // @0x40219d (empty)
    virtual void OnPrint(CDC* pDC, CPrintInfo* pInfo);              // @0x402bb6

// Implementation
public:
    virtual ~CTriangView();                                         // @0x401c49
    void PrintPageHeader(CDC* pDC, CPrintInfo* pInfo, CString& strHeader); // @0x402c81

// Generated message map functions
protected:
    afx_msg void OnLButtonDown(UINT nFlags, CPoint point);   // @0x4021b5
    afx_msg void OnRButtonDown(UINT nFlags, CPoint point);   // @0x40256f
    afx_msg void OnLButtonUp(UINT nFlags, CPoint point);     // @0x4026c0
    afx_msg void OnRButtonUp(UINT nFlags, CPoint point);     // @0x402cfc
    afx_msg void OnMouseMove(UINT nFlags, CPoint point);     // @0x402fb9
    DECLARE_MESSAGE_MAP()                                    // map @0x410358
};

inline CTriangDoc* CTriangView::GetDocument()
   { return (CTriangDoc*)m_pDocument; }
