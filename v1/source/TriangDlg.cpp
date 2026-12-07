/////////////////////////////////////////////////////////////////////////////
//	Triangulation Simulator 1.0
/////////////////////////////////////////////////////////////////////////////
//	Written by Iain J.R. Bennet
//	Honours Project - 95.495
//	Prosenjit K. Bose - Academic Advisor
//	Copyright 1998
/////////////////////////////////////////////////////////////////////////////
// TriangDlg.cpp : implementation file
/////////////////////////////////////////////////////////////////////////////

#include "stdafx.h"
#include "Triang.h"
#include "TriangDlg.h"

#ifdef _DEBUG
#define new DEBUG_NEW
#undef THIS_FILE
static char THIS_FILE[] = __FILE__;
#endif

/////////////////////////////////////////////////////////////////////////////
// CTriangDlg dialog


CTriangDlg::CTriangDlg(CWnd* pParent /*=NULL*/)
	: CDialog(CTriangDlg::IDD, pParent)
{
	m_algorithm = 0;
	//{{AFX_DATA_INIT(CTriangDlg)
		// NOTE: the ClassWizard will add member initialization here
	//}}AFX_DATA_INIT
}


void CTriangDlg::DoDataExchange(CDataExchange* pDX)
{
	CDialog::DoDataExchange(pDX);
	//{{AFX_DATA_MAP(CTriangDlg)
		// NOTE: the ClassWizard will add DDX and DDV calls here
	//}}AFX_DATA_MAP
}


BEGIN_MESSAGE_MAP(CTriangDlg, CDialog)
	//{{AFX_MSG_MAP(CTriangDlg)
	ON_BN_CLICKED(IDC_TriD, OnTriD)
	ON_BN_CLICKED(IDC_TriCD, OnTriCD)
	ON_BN_CLICKED(IDC_TriN, OnTriN)
	ON_BN_CLICKED(IDC_TriBO, OnTriBO)
	ON_BN_CLICKED(IDC_TriCBO, OnTriCBO)
	ON_BN_CLICKED(IDC_TriG, OnTriG)
	ON_BN_CLICKED(IDC_TriCG, OnTriCG)
	ON_BN_CLICKED(IDC_TriVG, OnTriVG)
	//}}AFX_MSG_MAP
END_MESSAGE_MAP()

/////////////////////////////////////////////////////////////////////////////
// CTriangDlg message handlers

/*	void OnTriD
 *	Handler for chosing a triangulation algorithm
 *	For Delaunay Triangulation
 */
void CTriangDlg::OnTriD() 
{
	m_algorithm = 1;
}

/*	void OnTriCD
 *	Handler for chosing a triangulation algorithm
 *	For Constrained Delaunay Triangulation
 */
void CTriangDlg::OnTriCD() 
{
	m_algorithm = 2;
}

/*	void OnTriN
 *	Handler for chosing a triangulation algorithm
 *	For None
 */
void CTriangDlg::OnTriN() 
{
	m_algorithm = 0;
}

/*	void OnTriBO
 *	Handler for chosing a triangulation algorithm
 *	For Triangulation by Otectomy
 */
void CTriangDlg::OnTriBO() 
{
	m_algorithm = 3;
}

/*	void OnTriCBO
 *	Handler for chosing a triangulation algorithm
 *	For Constrained Triangulation by Otectomy
 */
void CTriangDlg::OnTriCBO() 
{
	m_algorithm = 4;
	
}

/*	void OnTriG
 *	Handler for chosing a triangulation algorithm
 *	For Greedy Triangulation
 */
void CTriangDlg::OnTriG() 
{
	m_algorithm = 5;
	
}

/*	void OnTriCBO
 *	Handler for chosing a triangulation algorithm
 *	For Constrained Greedy Triangulation
 */
void CTriangDlg::OnTriCG() 
{
	m_algorithm = 6;
	
}

void CTriangDlg::OnTriVG() 
{
	m_algorithm = 7;
	
}
