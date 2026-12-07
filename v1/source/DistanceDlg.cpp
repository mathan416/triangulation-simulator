/////////////////////////////////////////////////////////////////////////////
//	Triangulation Simulator 1.0
/////////////////////////////////////////////////////////////////////////////
//	Written by Iain J.R. Bennet
//	Honours Project - 95.495
//	Prosenjit K. Bose - Academic Advisor
//	Copyright 1998
/////////////////////////////////////////////////////////////////////////////
// DistanceDlg.cpp : implementation file
/////////////////////////////////////////////////////////////////////////////

#include "stdafx.h"
#include "Triang.h"
#include "DistanceDlg.h"

#ifdef _DEBUG
#define new DEBUG_NEW
#undef THIS_FILE
static char THIS_FILE[] = __FILE__;
#endif

/////////////////////////////////////////////////////////////////////////////
// CDistanceDlg dialog


CDistanceDlg::CDistanceDlg(CWnd* pParent /*=NULL*/)
	: CDialog(CDistanceDlg::IDD, pParent)
{
	//{{AFX_DATA_INIT(CDistanceDlg)
	m_measureSL = 0.0f;
	m_measureUE = 0.0f;
	//}}AFX_DATA_INIT
}


void CDistanceDlg::DoDataExchange(CDataExchange* pDX)
{
	CDialog::DoDataExchange(pDX);
	//{{AFX_DATA_MAP(CDistanceDlg)
	DDX_Text(pDX, IDC_MEASURE_SL, m_measureSL);
	DDX_Text(pDX, IDC_MEASURE_UE, m_measureUE);
	//}}AFX_DATA_MAP
}


BEGIN_MESSAGE_MAP(CDistanceDlg, CDialog)
	//{{AFX_MSG_MAP(CDistanceDlg)
		// NOTE: the ClassWizard will add message map macros here
	//}}AFX_MSG_MAP
END_MESSAGE_MAP()

/////////////////////////////////////////////////////////////////////////////
// CDistanceDlg message handlers
