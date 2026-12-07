// ChildFrm.cpp : implementation of the CChildFrame class
// Reconstructed from Triang.exe. Unmodified AppWizard MDI child frame.
// sizeof(CChildFrame) == 0xc8; RTC @0x413158.

#include "stdafx.h"
#include "Triang.h"
#include "ChildFrm.h"

IMPLEMENT_DYNCREATE(CChildFrame, CMDIChildWnd)      // CreateObject @0x40f160

BEGIN_MESSAGE_MAP(CChildFrame, CMDIChildWnd)
END_MESSAGE_MAP()

// @0x40f27f
CChildFrame::CChildFrame() {}

// @0x40f2ee
CChildFrame::~CChildFrame() {}

// @0x40f356
BOOL CChildFrame::PreCreateWindow(CREATESTRUCT& cs)
{
    return CMDIChildWnd::PreCreateWindow(cs);
}
