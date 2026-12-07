// SpanningDlg.cpp : implementation file
//

#include "stdafx.h"
#include "Triang.h"
#include "SpanningDlg.h"

#ifdef _DEBUG
#define new DEBUG_NEW
#undef THIS_FILE
static char THIS_FILE[] = __FILE__;
#endif

/////////////////////////////////////////////////////////////////////////////
// CSpanningDlg dialog


CSpanningDlg::CSpanningDlg(CWnd* pParent /*=NULL*/)
	: CDialog(CSpanningDlg::IDD, pParent)
{
	//{{AFX_DATA_INIT(CSpanningDlg)
	m_measureSR = 0.0f;
	//}}AFX_DATA_INIT
}


void CSpanningDlg::DoDataExchange(CDataExchange* pDX)
{
	CDialog::DoDataExchange(pDX);
	//{{AFX_DATA_MAP(CSpanningDlg)
	DDX_Text(pDX, IDC_MEASURE_SR, m_measureSR);
	//}}AFX_DATA_MAP
}


BEGIN_MESSAGE_MAP(CSpanningDlg, CDialog)
	//{{AFX_MSG_MAP(CSpanningDlg)
		// NOTE: the ClassWizard will add message map macros here
	//}}AFX_MSG_MAP
END_MESSAGE_MAP()

/////////////////////////////////////////////////////////////////////////////
// CSpanningDlg message handlers
