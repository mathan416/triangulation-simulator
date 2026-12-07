// Triang.cpp : Defines the class behaviors for the application.
// Reconstructed from Triang.exe ("Triangulation Simulator Version 1.0",
// Iain J.R. Bennett, Carleton University 95.495 Honours Project, 1998).
// Standard AppWizard MDI skeleton; nothing project-specific beyond names.

#include "stdafx.h"
#include "Triang.h"
#include "MainFrm.h"
#include "ChildFrm.h"
#include "TriangDoc.h"
#include "TriangView.h"

/////////////////////////////////////////////////////////////////////////////
// CTriangApp

BEGIN_MESSAGE_MAP(CTriangApp, CWinApp)              // map @0x410008
    ON_COMMAND(ID_APP_ABOUT, OnAppAbout)            // 57664 -> @0x401390
    // Standard file based document commands
    ON_COMMAND(ID_FILE_NEW, CWinApp::OnFileNew)     // 57600
    ON_COMMAND(ID_FILE_OPEN, CWinApp::OnFileOpen)   // 57601
    // Standard print setup command
    ON_COMMAND(ID_FILE_PRINT_SETUP, CWinApp::OnFilePrintSetup) // 57606
END_MESSAGE_MAP()

// @0x401030
CTriangApp::CTriangApp()
    : CWinApp(NULL)
{
}

// The one and only CTriangApp object  (@0x413198, constructed by @0x4010bb)
CTriangApp theApp;

// @0x40110c
BOOL CTriangApp::InitInstance()
{
    Enable3dControls();                 // MFC #2299
    LoadStdProfileSettings(4);          // MRU list of 4 (INI file; no SetRegistryKey)

    CMultiDocTemplate* pDocTemplate;
    pDocTemplate = new CMultiDocTemplate(
        IDR_TRIANGTYPE,                 // 129 (0x81)
        RUNTIME_CLASS(CTriangDoc),      // RTC @0x4130a0
        RUNTIME_CLASS(CChildFrame),     // RTC @0x413158
        RUNTIME_CLASS(CTriangView));    // RTC @0x413078
    AddDocTemplate(pDocTemplate);

    // NOTE: string 129 is "\nTriang\nTriang\n\n\nTriang.Document\nTriang Document":
    // no filter/extension fields, so documents are saved WITHOUT an extension
    // ("Triang1", "Triang2", ...) and the Open dialog shows only "*.*".

    CMainFrame* pMainFrame = new CMainFrame;
    if (!pMainFrame->LoadFrame(IDR_MAINFRAME))     // 128, WS_OVERLAPPEDWINDOW|FWS_ADDTOTITLE
        return FALSE;
    m_pMainWnd = pMainFrame;

    CCommandLineInfo cmdInfo;
    ParseCommandLine(cmdInfo);
    if (!ProcessShellCommand(cmdInfo))
        return FALSE;

    pMainFrame->ShowWindow(m_nCmdShow);
    pMainFrame->UpdateWindow();
    return TRUE;
}

/////////////////////////////////////////////////////////////////////////////
// CAboutDlg dialog used for App About  (IDD_ABOUTBOX = 100)
//   "Triangulation Simulator Version 1.0"
//   "Carleton University School of Computer Science"
//   "Written by Iain J.R. Bennett"
//   "Honours Project  - 95.495"
//   "Prosenjit K. Bose, Academic Advisor"
//   "Copyright (c) 1998"

class CAboutDlg : public CDialog
{
public:
    CAboutDlg();                                        // @0x4012c9
    enum { IDD = IDD_ABOUTBOX };
protected:
    virtual void DoDataExchange(CDataExchange* pDX);   // @0x40133c
    DECLARE_MESSAGE_MAP()
};

CAboutDlg::CAboutDlg() : CDialog(CAboutDlg::IDD) {}

void CAboutDlg::DoDataExchange(CDataExchange* pDX)
{
    CDialog::DoDataExchange(pDX);
}

BEGIN_MESSAGE_MAP(CAboutDlg, CDialog)
END_MESSAGE_MAP()

// @0x401390
void CTriangApp::OnAppAbout()
{
    CAboutDlg aboutDlg;
    aboutDlg.DoModal();
}
