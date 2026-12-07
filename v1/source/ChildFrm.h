/////////////////////////////////////////////////////////////////////////////
//	Triangulation Simulator 1.0
/////////////////////////////////////////////////////////////////////////////
//	Written by Iain J.R. Bennet
//	Honours Project - 95.495
//	Prosenjit K. Bose - Academic Advisor
//	Copyright 1998
/////////////////////////////////////////////////////////////////////////////
// ChildFrm.h : interface of the CChildFrame class
// Code developed by Microsoft VisualC++ 4.0
/////////////////////////////////////////////////////////////////////////////

class CChildFrame : public CMDIChildWnd
{
	DECLARE_DYNCREATE(CChildFrame)
public:
	CChildFrame();

// Attributes
public:

// Operations
public:

// Overrides
	// ClassWizard generated virtual function overrides
	//{{AFX_VIRTUAL(CChildFrame)
	virtual BOOL PreCreateWindow(CREATESTRUCT& cs);
	//}}AFX_VIRTUAL

// Implementation
public:
	virtual ~CChildFrame();
#ifdef _DEBUG
	virtual void AssertValid() const;
	virtual void Dump(CDumpContext& dc) const;
#endif

// Generated message map functions
protected:
	//{{AFX_MSG(CChildFrame)
		// NOTE - the ClassWizard will add and remove member functions here.
		//    DO NOT EDIT what you see in these blocks of generated code!
	//}}AFX_MSG
	DECLARE_MESSAGE_MAP()
};

/////////////////////////////////////////////////////////////////////////////
