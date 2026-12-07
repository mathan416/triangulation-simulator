/////////////////////////////////////////////////////////////////////////////
//	Triangulation Simulator 1.0
/////////////////////////////////////////////////////////////////////////////
//	Written by Iain J.R. Bennet
//	Honours Project - 95.495
//	Prosenjit K. Bose - Academic Advisor
//	Copyright 1998
/////////////////////////////////////////////////////////////////////////////
// TriangView.cpp : implementation of the CTriangView class
/////////////////////////////////////////////////////////////////////////////

#include "stdafx.h"

#include "Triang.h"
#include "TriangDoc.h"
#include "TriangView.h"

#ifdef _DEBUG
#define new DEBUG_NEW
#undef THIS_FILE
static char THIS_FILE[] = __FILE__;
#endif

/////////////////////////////////////////////////////////////////////////////
// CTriangView

IMPLEMENT_DYNCREATE(CTriangView, CScrollView)

BEGIN_MESSAGE_MAP(CTriangView, CScrollView)
	//{{AFX_MSG_MAP(CTriangView)
	ON_WM_LBUTTONDOWN()
	ON_WM_RBUTTONDOWN()
	ON_WM_LBUTTONUP()
	ON_WM_RBUTTONUP()
	ON_WM_MOUSEMOVE()
	//}}AFX_MSG_MAP
	// Standard printing commands
	ON_COMMAND(ID_FILE_PRINT, CView::OnFilePrint)
	ON_COMMAND(ID_FILE_PRINT_DIRECT, CView::OnFilePrint)
	ON_COMMAND(ID_FILE_PRINT_PREVIEW, CView::OnFilePrintPreview)
END_MESSAGE_MAP()

/////////////////////////////////////////////////////////////////////////////
// CTriangView construction/destruction

CTriangView::CTriangView()
{
	// TODO: add construction code here

}

CTriangView::~CTriangView()
{
}

BOOL CTriangView::PreCreateWindow(CREATESTRUCT& cs)
{
	// TODO: Modify the Window class or styles here by modifying
	//  the CREATESTRUCT cs

	return CView::PreCreateWindow(cs);
}

/////////////////////////////////////////////////////////////////////////////
// CTriangView drawing

/*	void OnDraw
 *	Handler: When the document needs to be redrawn
 */
void CTriangView::OnDraw(CDC* pDC)
{
	int n,i;
	
	CLink aLink;
	CNode aNode, bNode;
	CTriangDoc* pDoc = GetDocument();
	CPoint edgePoint1, edgePoint2;
	
	ASSERT_VALID(pDoc);

	// Draw nodes
	CNodeArray& CTDNodes = pDoc->m_CTDNodes;
	CTDNodes.DrawNodes( pDC, 0,0,0 );


	// Draw red links - regular edges
	POSITION pos;
	n = pDoc->m_CTDEdges.GetSize();
	for(i=0; i < pDoc->m_CTDEdges.GetSize(); i++)
	{
		pDoc->m_CTDEdges[i].DrawLink(pDC,255,0,0);
	}

	// Draw green links - constrained edges
	CTypedPtrList<CObList, CConstrainedLink*>& constrLinkList = pDoc->m_CTDConstrainedEdges;
	pos = constrLinkList.GetHeadPosition();
	while (pos != NULL)
	{
		CConstrainedLink* pConstrLink = constrLinkList.GetNext(pos);
		pConstrLink->DrawLink(pDC, 0, 255, 0);
	}

	// If in Shortest Path mode
	if (!pDoc->m_triPathMode)
	{
		if (pDoc->m_CTDPath.GetArraySize() > 1)
		{

			// Draw the path nodes
			for(i=1; i < (pDoc->m_CTDPath.GetArraySize()-1); i++)
			{
				pDoc->m_CTDPath[i].DrawNode(pDC,0,0,255);
			}

			pDoc->m_CTDPath[0].DrawNode(pDC,255,0,255);
			pDoc->m_CTDPath[pDoc->m_CTDPath.GetArraySize()-1].DrawNode(pDC,255,0,255);

			// Draw the actual path
			CPen penNode;
			penNode.CreatePen(PS_SOLID, 1, RGB(0,0,255));
			CPen* pOldPen = pDC->SelectObject( &penNode );

			edgePoint1 = pDoc->m_CTDPath[0].GetNodePoint();
			
			pDC->MoveTo(edgePoint1);

			for(i=1; i < pDoc->m_CTDPath.GetArraySize(); i++)
			{
				edgePoint2 = pDoc->m_CTDPath[i].GetNodePoint();
				pDC->LineTo(edgePoint2);
				edgePoint1 = edgePoint2;
				pDC->MoveTo(edgePoint1);
			}

			edgePoint2 = pDoc->m_CTDPath[0].GetNodePoint();
			pDC->LineTo(edgePoint2);

			pDC->SelectObject( pOldPen );
			
		}
	}

}

/////////////////////////////////////////////////////////////////////////////
// CTriangView printing

/*	BOOL OnPreparePrinting
 *	Handler: When the document is being prepared for printing
 */
BOOL CTriangView::OnPreparePrinting(CPrintInfo* pInfo)
{
	pInfo->SetMaxPage(1);
	BOOL bRet = DoPreparePrinting(pInfo);
	pInfo->m_nNumPreviewPages = 1;

	return bRet;
}

/*	void OnBeginPrinting
 *	Handler: When the document begins printing
 */
void CTriangView::OnBeginPrinting(CDC* /*pDC*/, CPrintInfo* /*pInfo*/)
{
	// TODO: add extra initialization before printing
}

/*	void OnEndPrinting
 *	Handler: When the document ends printing
 */
void CTriangView::OnEndPrinting(CDC* /*pDC*/, CPrintInfo* /*pInfo*/)
{
	// TODO: add cleanup after printing
}

/////////////////////////////////////////////////////////////////////////////
// CTriangView diagnostics

#ifdef _DEBUG
void CTriangView::AssertValid() const
{
	CScrollView::AssertValid();
}

void CTriangView::Dump(CDumpContext& dc) const
{
	CScrollView::Dump(dc);
}

CTriangDoc* CTriangView::GetDocument() // non-debug version is inline
{
	ASSERT(m_pDocument->IsKindOf(RUNTIME_CLASS(CTriangDoc)));
	return (CTriangDoc*)m_pDocument;
}
#endif //_DEBUG

/////////////////////////////////////////////////////////////////////////////
// CTriangView message handlers


/*	void OnLButtonDown
 *	Handler: When the left mouse button is clicked on the document
 */
void CTriangView::OnLButtonDown(UINT nFlags, CPoint point) 
{
	CClientDC dc(this);
	OnPrepareDC(&dc);
	dc.DPtoLP(&point);

	CPoint aPoint;
	CNode aNode;


	CTriangDoc* pDoc = GetDocument();

	CPen* pOldPen = dc.SelectObject( pDoc->GetCurrentPen());
	CPen penLink;

	m_pNodeCur = GetDocument()->NewNode();


	if(!(pDoc->m_triPathMode))
	{	
	
		// draw a blue line to the point we will chose as the
		// end point 
		if( !penLink.CreatePen(PS_SOLID, 2, RGB(0,0,255)))
			return;
		pOldPen = dc.SelectObject( &penLink );

		aPoint = pDoc->m_CTDNodes.FindClosestNeighbour(point);
		
		pDoc->m_CTDStartNode.SetNodePoint(aPoint);

		dc.MoveTo( aPoint );
		dc.LineTo( aPoint.x+5, aPoint.y);
		dc.LineTo( aPoint.x-5, aPoint.y);

		dc.MoveTo( aPoint );
		dc.LineTo( aPoint.x, aPoint.y+5);
		dc.LineTo( aPoint.x, aPoint.y-5);

		m_ptPrev = point;
	}
	
	SetCapture();
	return;

	// add to arrayofnode dt
	// TODO: Add your message handler code here and/or call default
	CView::OnLButtonDown(nFlags, point);
}

/*	void OnRButtonDown
 *	Handler: When the right mouse button is clicked on the document
 */
void CTriangView::OnRButtonDown(UINT nFlags, CPoint point) 
{
	CClientDC dc(this);
	OnPrepareDC(&dc);
	dc.DPtoLP(&point);

	CTriangDoc* pDoc = GetDocument();

	// get a new node and add the previous point to the new
	// edge to be added 
	if(pDoc->m_triPathMode)
	{
		m_pNodePrev = GetDocument()->NewNode();
		m_pNodePrev->SetNodePoint(m_ptPrev);
		m_pNodeCur = GetDocument()->NewNode();
		
		SetCapture();

		m_pCEdge = GetDocument()->NewConstrainedEdge();
		m_pCEdge->Add(*m_pNodePrev);
	}
	return;

	// TODO: Add your message handler code here and/or call default
	
	CView::OnRButtonDown(nFlags, point);
}

/*	void OnLButtonUp
 *	Handler: When the left mouse button is released
 */
void CTriangView::OnLButtonUp(UINT nFlags, CPoint point) 
{
	if( GetCapture() != this )
		return;
	CTriangDoc* pDoc = GetDocument();
	CClientDC dc( this );
	OnPrepareDC(&dc);
	dc.DPtoLP(&point);

	CPoint aPoint, startPoint, endPoint;
	CNode aNode;

	CPen* pOldPen = dc.SelectObject( pDoc->GetCurrentPen());
	CPen penNode;

	// draw a node where we release the left mouse button
	// if in triangulate mode
	if(pDoc->m_triPathMode)
	{
		m_pNodeCur->SetNodePoint(point);
		
		pDoc->m_CTDStartNode.SetNodePoint(point);

		pDoc->m_CTDNodes.Add(*m_pNodeCur);

		dc.MoveTo( point );
		dc.LineTo( point.x+5, point.y);
		dc.LineTo( point.x-5, point.y);

		dc.MoveTo( point );
		dc.LineTo( point.x, point.y+5);
		dc.LineTo( point.x, point.y-5);

		m_ptPrev = point;

		dc.SelectObject(pOldPen);
		pDoc->UpdateAllViews(this, 0L, m_pNodeCur);
		ReleaseCapture();

	} else if (!(pDoc->m_triPathMode))
	{
		// if in shortest path mode draw the start
		// and end nodes
		pDoc->m_CTDEndNode.SetNodePoint(m_ptPrev);

		if( !penNode.CreatePen(PS_SOLID, 1, RGB(0,0,255)))
			return;
		pOldPen = dc.SelectObject( &penNode );

		startPoint = pDoc->m_CTDStartNode.GetNodePoint();
		dc.MoveTo( startPoint );
		dc.LineTo( startPoint.x+5, startPoint.y);
		dc.LineTo( startPoint.x-5, startPoint.y);

		dc.MoveTo( startPoint );
		dc.LineTo( startPoint.x, startPoint.y+5);
		dc.LineTo( startPoint.x, startPoint.y-5);


		endPoint = pDoc->m_CTDEndNode.GetNodePoint();
		dc.MoveTo( endPoint );
		dc.LineTo( endPoint.x+5, endPoint.y);
		dc.LineTo( endPoint.x-5, endPoint.y);

		dc.MoveTo( endPoint );
		dc.LineTo( endPoint.x, endPoint.y+5);
		dc.LineTo( endPoint.x, endPoint.y-5);
	
		// draw the line between the points signifying the start node
		dc.MoveTo( startPoint );
		dc.LineTo( endPoint );

		dc.SelectObject(pOldPen);
	
		pDoc->UpdateAllViews(this, 0L, m_pNodeCur);
		ReleaseCapture();

		if(!pDoc->m_arraysAllocated)
			pDoc->FindShortestPaths();
		pDoc->Path(startPoint, endPoint);
		pDoc->ShowDistance();
	}
		

	return;
	CView::OnLButtonUp(nFlags, point);
}

void CTriangView::OnUpdate(CView* pSender, LPARAM lHint, CObject* pHint) 
{
	Invalidate();
	return;
}

void CTriangView::OnInitialUpdate() 
{
	CScrollView::OnInitialUpdate();
	SetScrollSizes( MM_LOENGLISH, GetDocument()->GetDocSize());
}

/*	void OnPrint
 *	Handler: When the document told to print.
 */
void CTriangView::OnPrint(CDC* pDC, CPrintInfo* pInfo) 
{
	CString strHeader = GetDocument()->GetTitle();

	PrintPageHeader(pDC, pInfo, strHeader);
	pDC->SetWindowOrg(pInfo->m_rectDraw.left, -pInfo->m_rectDraw.top);
	OnDraw(pDC);

	return;
	
	CScrollView::OnPrint(pDC, pInfo);
}

/*	void PrintPageHeader
 *	Handler: Printing the page header 
 */
void CTriangView::PrintPageHeader(CDC* pDC, CPrintInfo* pInfo, CString& strHeader)
{
	pDC->SetTextAlign(TA_LEFT);

	pDC->TextOut(0,-25,strHeader);
	TEXTMETRIC textMetric;
	pDC->GetTextMetrics(&textMetric);
	int y = -35 - textMetric.tmHeight;

	pDC->MoveTo(0,y);
	pDC->LineTo(pInfo->m_rectDraw.right, y);
	y -= 25;
	pInfo->m_rectDraw.top += y;
}

/*	void OnRButtonUp
 *	Handler: When the right mouse button is released
 */
void CTriangView::OnRButtonUp(UINT nFlags, CPoint point) 
{
	BOOL linesCross;
	POSITION pos;
	CLink* tempConstrLink;
	if( GetCapture() != this )
		return;
	CTriangDoc* pDoc = GetDocument();
	CClientDC dc( this );
	OnPrepareDC(&dc);
	dc.DPtoLP(&point);
	linesCross = FALSE;

	// if in triangulate mode
	if(pDoc->m_triPathMode)
		{
			CPen* pOldPen = dc.SelectObject( pDoc->GetCurrentPen());

			// add the current node to the edge and add it to the 
			// list of constrained edges
 
			m_pNodeCur->SetNodePoint(point);
			m_pCEdge->Add(*m_pNodeCur);

			// if constrained edges cross over other constrained edges
			// do not allow those nodes to be added
			pos = pDoc->m_CTDConstrainedEdges.GetHeadPosition();
			while (pos != NULL)
			{
				tempConstrLink = pDoc->m_CTDConstrainedEdges.GetNext(pos);
		
				if(pDoc->Intersect(m_pCEdge->GetAt(0),m_pCEdge->GetAt(1),tempConstrLink->GetAt(0),tempConstrLink->GetAt(1) ))
					linesCross = TRUE;
			}
					
			if (!linesCross)
			{
				pDoc->m_CTDNodes.Add(*m_pNodeCur);
				pDoc->m_CTDConstrainedEdges.AddTail(m_pCEdge);
				
				// draw the edge representing the constrained link
				CPen penLink;
				if( !penLink.CreatePen(PS_SOLID, 1, RGB(0,255,0)))
					return;
				pOldPen = dc.SelectObject( &penLink );
				
				dc.MoveTo( m_ptPrev );
				dc.LineTo( point );

				dc.SelectObject( pOldPen );

				dc.MoveTo( point );
				dc.LineTo( point.x+5, point.y);
				dc.LineTo( point.x-5, point.y);

				dc.MoveTo( point );
				dc.LineTo( point.x, point.y+5);
				dc.LineTo( point.x, point.y-5);

				dc.SelectObject(pOldPen);
				pDoc->UpdateAllViews(this, 0L, m_pNodeCur);
				ReleaseCapture();
				m_ptPrev = point;
			}
	}
	linesCross = FALSE;
	pDoc->UpdateAllViews(this, 0L, m_pNodeCur);
	ReleaseCapture();
	return;
	// TODO: Add your message handler code here and/or call default
	
	CScrollView::OnRButtonUp(nFlags, point);
}


/*	void OnMouseMove
 *	Handler: When the mouse is moved over the document
 */
void CTriangView::OnMouseMove(UINT nFlags, CPoint point) 
{
	// TODO: Add your message handler code here and/or call default
	if( GetCapture() != this)
		return;

	CTriangDoc* pDoc = GetDocument();
	CPoint startPoint, endPoint, prevPoint;

	// if in shortest path mode
	if(!pDoc->m_triPathMode)
	{
		CClientDC dc( this );
		OnPrepareDC(&dc);
		dc.DPtoLP(&point);
		CPen* pOldPen = dc.SelectObject(pDoc->GetCurrentPen());
		CPen penLink;

		startPoint = pDoc->m_CTDStartNode.GetNodePoint();
		endPoint = pDoc->m_CTDNodes.FindClosestNeighbour(point);

		// if the end point does not change, save processor time
		// and do nothing
		if (m_ptPrev != endPoint)
		{
			// at the previous edge, grey it out
			m_ptPrev = endPoint;
			pDoc->m_CTDEndNode.SetNodePoint(endPoint);

			// draw the thick blue line to new end points
			if( !penLink.CreatePen(PS_SOLID, 2, RGB(0,0,255)))
				return;
			pOldPen = dc.SelectObject( &penLink );

			dc.MoveTo(startPoint);
			dc.LineTo(endPoint);
		
			dc.SelectObject(pOldPen);
			return;
		}
	}


	CScrollView::OnMouseMove(nFlags, point);
}

