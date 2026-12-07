/////////////////////////////////////////////////////////////////////////////
//	Triangulation Simulator 1.0
/////////////////////////////////////////////////////////////////////////////
//	Written by Iain J.R. Bennet
//	Honours Project - 95.495
//	Prosenjit K. Bose - Academic Advisor
//	Copyright 1998
/////////////////////////////////////////////////////////////////////////////
// TriangDlg.h : header file
// Code developed by Microsoft VisualC++ 4.0
/////////////////////////////////////////////////////////////////////////////

/////////////////////////////////////////////////////////////////////////////
// CTriangDlg dialog

class CTriangDlg : public CDialog
{
// Construction
public:
	int m_algorithm;									// algorithm to use
	CTriangDlg(CWnd* pParent = NULL);   // standard constructor

// Dialog Data
	//{{AFX_DATA(CTriangDlg)
	enum { IDD = IDD_TRIANGBOX };
		// NOTE: the ClassWizard will add data members here
	//}}AFX_DATA


// Overrides
	// ClassWizard generated virtual function overrides
	//{{AFX_VIRTUAL(CTriangDlg)
	protected:
	virtual void DoDataExchange(CDataExchange* pDX);    // DDX/DDV support
	//}}AFX_VIRTUAL

// Implementation
protected:

	// Generated message map functions
	//{{AFX_MSG(CTriangDlg)
	afx_msg void OnTriD();
	afx_msg void OnTriCD();
	afx_msg void OnTriN();
	afx_msg void OnTriBO();
	afx_msg void OnTriCBO();
	afx_msg void OnTriG();
	afx_msg void OnTriCG();
	afx_msg void OnTriVG();
	//}}AFX_MSG
	DECLARE_MESSAGE_MAP()
};
