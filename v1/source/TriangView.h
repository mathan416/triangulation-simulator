/////////////////////////////////////////////////////////////////////////////
//	Triangulation Simulator 1.0
/////////////////////////////////////////////////////////////////////////////
//	Written by Iain J.R. Bennet
//	Honours Project - 95.495
//	Prosenjit K. Bose - Academic Advisor
//	Copyright 1998
/////////////////////////////////////////////////////////////////////////////
// TriangView.h : interface of the CTriangView class
//
/////////////////////////////////////////////////////////////////////////////

class CTriangView : public CScrollView
{
protected:
	// Protected member variables
	CNode* m_pNodeCur;									// pointer to current node
	CNode* m_pNodePrev;									// pointer to previous node
	CConstrainedLink* m_pCEdge;							// constrained edge
	CPoint m_ptPrev;									// previous point

	CTriangView();
	DECLARE_DYNCREATE(CTriangView)

public:
	void PrintPageHeader(CDC* pDC, CPrintInfo* pInfo, CString& strHeader);
	CTriangDoc* GetDocument();
	
// Overrides
	// ClassWizard generated virtual function overrides
	//{{AFX_VIRTUAL(CTriangView)
	public:
	virtual void OnDraw(CDC* pDC);  // overridden to draw this view
	virtual BOOL PreCreateWindow(CREATESTRUCT& cs);
	virtual void OnInitialUpdate();
	protected:
	virtual BOOL OnPreparePrinting(CPrintInfo* pInfo);
	virtual void OnBeginPrinting(CDC* pDC, CPrintInfo* pInfo);
	virtual void OnEndPrinting(CDC* pDC, CPrintInfo* pInfo);
	virtual void OnUpdate(CView* pSender, LPARAM lHint, CObject* pHint);
	virtual void OnPrint(CDC* pDC, CPrintInfo* pInfo);
	//}}AFX_VIRTUAL

// Implementation
public:
	virtual ~CTriangView();
#ifdef _DEBUG
	virtual void AssertValid() const;
	virtual void Dump(CDumpContext& dc) const;
#endif

protected:

// Generated message map functions
protected:
	//{{AFX_MSG(CTriangView)
	afx_msg void OnLButtonDown(UINT nFlags, CPoint point);
	afx_msg void OnRButtonDown(UINT nFlags, CPoint point);
	afx_msg void OnLButtonUp(UINT nFlags, CPoint point);
	afx_msg void OnRButtonUp(UINT nFlags, CPoint point);
	afx_msg void OnMouseMove(UINT nFlags, CPoint point);
	//}}AFX_MSG
	DECLARE_MESSAGE_MAP()
};

#ifndef _DEBUG  // debug version in TriangView.cpp
inline CTriangDoc* CTriangView::GetDocument()
   { return (CTriangDoc*)m_pDocument; }
#endif

/////////////////////////////////////////////////////////////////////////////
