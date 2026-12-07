// Dialogs.cpp : CTriangulateDlg (IDD 132) and CDistanceDlg (IDD 134)
// Reconstructed from Triang.exe. Both live in the 0x403b00-0x403e70 range.

#include "stdafx.h"
#include "Triang.h"
#include "resource.h"

/////////////////////////////////////////////////////////////////////////////
// CDistanceDlg  -- "Distances Measured" (shown after a shortest-path query)
// vtable @0x4105b0, sizeof 0x68

class CDistanceDlg : public CDialog
{
public:
    CDistanceDlg(CWnd* pParent = NULL);             // @0x403b00
    enum { IDD = IDD_DISTANCES };                   // 134 (0x86)
    float m_fStraightLine;   // +0x60  IDC 1009 "Straight line:"
    float m_fUsingEdges;     // +0x64  IDC 1008 "Using edges:"
protected:
    virtual void DoDataExchange(CDataExchange* pDX);  // @0x403b8e
    DECLARE_MESSAGE_MAP()
};

CDistanceDlg::CDistanceDlg(CWnd* pParent)
    : CDialog(CDistanceDlg::IDD, pParent)
{
    m_fStraightLine = 0.0f;
    m_fUsingEdges   = 0.0f;
}

void CDistanceDlg::DoDataExchange(CDataExchange* pDX)
{
    CDialog::DoDataExchange(pDX);
    DDX_Text(pDX, IDC_STRAIGHT, m_fStraightLine);   // 1009 (0x3f1)
    DDX_Text(pDX, IDC_EDGES,    m_fUsingEdges);     // 1008 (0x3f0)
}

BEGIN_MESSAGE_MAP(CDistanceDlg, CDialog)
END_MESSAGE_MAP()

// Caller (CTriangDoc::ShowDistances @0x407953, reconstructed for context):
//   CDistanceDlg dlg;
//   dlg.m_fStraightLine = m_startNode.Distance(CNode(m_endNode));          // Euclidean
//   int i = m_nodes.IndexOf(CNode(m_startNode));                           // @0x40b94d
//   int j = m_nodes.IndexOf(CNode(m_endNode));
//   dlg.m_fUsingEdges = m_ppDist[i][j];          // NO check for i/j == -1  (bug D1)
//   UpdateAllViews(NULL);
//   dlg.DoModal();
// The ratio m_fUsingEdges / m_fStraightLine is the dilation (stretch factor)
// of the triangulation for that pair -- the quantity the project studies.

/////////////////////////////////////////////////////////////////////////////
// CTriangulateDlg  -- "Triangulate Points" (Tools > Triangulate Points..., F12)
// vtable @0x410750, sizeof 0x64

enum TriangMethod {
    TM_NONE                  = 0,   // IDC 1005 "&None"
    TM_DELAUNAY              = 1,   // IDC 1003 "&Delaunay"
    TM_CONSTRAINED_DELAUNAY  = 2,   // IDC 1004 "&Constricted Delaunay"
    TM_OTECTOMY              = 3,   // IDC 1006 "By &Otectomy"   (ear removal)
    TM_CONSTRAINED_OTECTOMY  = 4,   // IDC 1007 "Constricted &By Otectomy"
    TM_GREEDY                = 5,   // IDC 1010 "&Greedy"
    TM_CONSTRAINED_GREEDY    = 6,   // IDC 1011 "Constricted G&reedy"
};

class CTriangulateDlg : public CDialog
{
public:
    CTriangulateDlg(CWnd* pParent = NULL);          // @0x403cb0
    enum { IDD = IDD_TRIANGULATE };                 // 132 (0x84)
    int m_nMethod;                                  // +0x60
protected:
    virtual void DoDataExchange(CDataExchange* pDX);  // @0x403d34 (base only -- no DDX_Radio)
    afx_msg void OnDelaunay();                 // @0x403d88  m_nMethod = 1
    afx_msg void OnConstrainedDelaunay();      // @0x403da8  m_nMethod = 2
    afx_msg void OnNone();                     // @0x403dc8  m_nMethod = 0
    afx_msg void OnOtectomy();                 // @0x403de8  m_nMethod = 3
    afx_msg void OnConstrainedOtectomy();      // @0x403e08  m_nMethod = 4
    afx_msg void OnGreedy();                   // @0x403e28  m_nMethod = 5
    afx_msg void OnConstrainedGreedy();        // @0x403e48  m_nMethod = 6
    DECLARE_MESSAGE_MAP()
};

CTriangulateDlg::CTriangulateDlg(CWnd* pParent)
    : CDialog(CTriangulateDlg::IDD, pParent)
{
    m_nMethod = TM_NONE;
}

void CTriangulateDlg::DoDataExchange(CDataExchange* pDX)
{
    CDialog::DoDataExchange(pDX);
    // BUG (UI): no DDX_Radio and no CheckRadioButton in OnInitDialog -> the dialog
    // opens with NO radio button selected (even though m_nMethod == None), and it
    // never shows the previously chosen method.
}

BEGIN_MESSAGE_MAP(CTriangulateDlg, CDialog)         // map @0x410690
    ON_BN_CLICKED(IDC_DELAUNAY,             OnDelaunay)              // 1003
    ON_BN_CLICKED(IDC_CONSTR_DELAUNAY,      OnConstrainedDelaunay)   // 1004
    ON_BN_CLICKED(IDC_NONE,                 OnNone)                  // 1005
    ON_BN_CLICKED(IDC_OTECTOMY,             OnOtectomy)              // 1006
    ON_BN_CLICKED(IDC_CONSTR_OTECTOMY,      OnConstrainedOtectomy)   // 1007
    ON_BN_CLICKED(IDC_GREEDY,               OnGreedy)                // 1010
    ON_BN_CLICKED(IDC_CONSTR_GREEDY,        OnConstrainedGreedy)     // 1011
END_MESSAGE_MAP()

void CTriangulateDlg::OnDelaunay()            { m_nMethod = TM_DELAUNAY; }
void CTriangulateDlg::OnConstrainedDelaunay() { m_nMethod = TM_CONSTRAINED_DELAUNAY; }
void CTriangulateDlg::OnNone()                { m_nMethod = TM_NONE; }
void CTriangulateDlg::OnOtectomy()            { m_nMethod = TM_OTECTOMY; }
void CTriangulateDlg::OnConstrainedOtectomy() { m_nMethod = TM_CONSTRAINED_OTECTOMY; }
void CTriangulateDlg::OnGreedy()              { m_nMethod = TM_GREEDY; }
void CTriangulateDlg::OnConstrainedGreedy()   { m_nMethod = TM_CONSTRAINED_GREEDY; }
