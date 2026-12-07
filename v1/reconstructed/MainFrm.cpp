// MainFrm.cpp : implementation of the CMainFrame class
// Reconstructed from Triang.exe. Unmodified AppWizard MDI frame.
// sizeof(CMainFrame) == 0x1e4; m_wndToolBar @+0xc4, m_wndStatusBar @+0x144.

#include "stdafx.h"
#include "Triang.h"
#include "MainFrm.h"

IMPLEMENT_DYNAMIC(CMainFrame, CMDIFrameWnd)         // RTC @0x413040

BEGIN_MESSAGE_MAP(CMainFrame, CMDIFrameWnd)
    ON_WM_CREATE()                                  // -> @0x401875
END_MESSAGE_MAP()

static UINT indicators[] =                          // @0x413058
{
    ID_SEPARATOR,           // status line indicator
    ID_INDICATOR_CAPS,      // 0xE701
    ID_INDICATOR_NUM,       // 0xE702
    ID_INDICATOR_SCRL,      // 0xE703
};

// @0x401724
CMainFrame::CMainFrame() {}

// @0x4017d5
CMainFrame::~CMainFrame() {}

// @0x401875
int CMainFrame::OnCreate(LPCREATESTRUCT lpCreateStruct)
{
    if (CMDIFrameWnd::OnCreate(lpCreateStruct) == -1)
        return -1;

    if (!m_wndToolBar.Create(this) ||                       // style 0x50002800, AFX_IDW_TOOLBAR
        !m_wndToolBar.LoadToolBar(IDR_MAINFRAME))           // 128
    {
        TRACE0("Failed to create toolbar\n");
        return -1;
    }

    if (!m_wndStatusBar.Create(this) ||
        !m_wndStatusBar.SetIndicators(indicators, sizeof(indicators)/sizeof(UINT)))
    {
        TRACE0("Failed to create status bar\n");
        return -1;
    }

    m_wndToolBar.SetBarStyle(m_wndToolBar.GetBarStyle() |
        CBRS_TOOLTIPS | CBRS_FLYBY | CBRS_SIZE_DYNAMIC);    // |= 0x34

    m_wndToolBar.EnableDocking(CBRS_ALIGN_ANY);
    EnableDocking(CBRS_ALIGN_ANY);
    DockControlBar(&m_wndToolBar);
    return 0;
}

// @0x401997
BOOL CMainFrame::PreCreateWindow(CREATESTRUCT& cs)
{
    return CMDIFrameWnd::PreCreateWindow(cs);
}
