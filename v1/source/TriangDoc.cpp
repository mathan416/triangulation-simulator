/////////////////////////////////////////////////////////////////////////////
//	Triangulation Simulator 1.0
/////////////////////////////////////////////////////////////////////////////
//	Written by Iain J.R. Bennet
//	Honours Project - 95.495
//	Prosenjit K. Bose - Academic Advisor
//	Copyright 1998
/////////////////////////////////////////////////////////////////////////////
// TriangDoc.cpp : 
//	implementation of the classes:
//		- CTriangDoc
//		- CNode
//		- CNodeArray
//		- CLink
//		- CConstrainedLink
//		- CVector
//		- CCircle
//
/////////////////////////////////////////////////////////////////////////////

#include "stdafx.h"
#include <math.h>
#include "Triang.h"

#include "TriangDlg.h"
#include "DistanceDlg.h"
#include "SpanningDlg.h"

#include "TriangDoc.h"

#ifdef _DEBUG
#define new DEBUG_NEW
#undef THIS_FILE
static char THIS_FILE[] = __FILE__;
#endif

/////////////////////////////////////////////////////////////////////////////
// CTriangDoc

// IMPLEMENT_DYNCREATE(CTriangDoc, CDocument)
//IMPLEMENT_SERIAL(CTriangDoc, CDocument, 1)

BEGIN_MESSAGE_MAP(CTriangDoc, CDocument)
	//{{AFX_MSG_MAP(CTriangDoc)
	ON_COMMAND(ID_EDIT_CLEAR_ALL, OnEditClearAll)
	ON_COMMAND(ID_TOOLS_TRIANGULATEPOINTS, OnToolsTriangulatepoints)
	ON_UPDATE_COMMAND_UI(ID_EDIT_CLEAR_ALL, OnUpdateEditClearAll)
	ON_UPDATE_COMMAND_UI(ID_TOOLS_TRIANGULATEPOINTS, OnUpdateToolsTriangulatepoints)
	ON_UPDATE_COMMAND_UI(ID_TOOLS_SHORTEST_PATH, OnUpdateToolsShortestPath)
	ON_UPDATE_COMMAND_UI(ID_TOOLS_TRIANGULATE, OnUpdateToolsTriangulate)
	ON_COMMAND(ID_TOOLS_SHORTEST_PATH, OnToolsShortestPath)
	ON_COMMAND(ID_TOOLS_TRIANGULATE, OnToolsTriangulate)
	ON_COMMAND(ID_TOOLS_SPANNINGRATIO, OnToolsSpanningratio)
	ON_UPDATE_COMMAND_UI(ID_TOOLS_SPANNINGRATIO, OnUpdateToolsSpanningratio)
	//}}AFX_MSG_MAP
END_MESSAGE_MAP()

/////////////////////////////////////////////////////////////////////////////
// CTriangDoc construction/destruction

CTriangDoc::CTriangDoc()
{
	// TODO: add one-time construction code here
	m_arraysAllocated = FALSE;
	m_algorithm = 0;
}

CTriangDoc::~CTriangDoc()
{
	DeletePathArrays();
}

/*	void OnNewDocument
 *	Handler when a user opens a new document
 */
BOOL CTriangDoc::OnNewDocument()
{
	if (!CDocument::OnNewDocument())
		return FALSE;

	InitDocument();

	return TRUE;
}

/////////////////////////////////////////////////////////////////////////////
// CTriangDoc serialization

IMPLEMENT_SERIAL(CTriangDoc, CDocument, 1)
void CTriangDoc::Serialize(CArchive& ar)
{
	int i,n;
	CLink tempLink;

	if (ar.IsStoring())
	{
		ar << (WORD)m_algorithm;
		ar << (WORD)m_nPenWidth;
		ar << (WORD)m_triPathMode;
	
		m_CTDNodes.Serialize(ar);

		ar << (WORD) m_CTDEdges.GetSize();
		for (i=0; i<m_CTDEdges.GetSize(); i++)
		{
			m_CTDEdges[i].Serialize(ar);
		} 
		
		m_CTDConstrainedEdges.Serialize(ar);
	}
	else
	{
		WORD w;
		ar >> w;
		m_algorithm = (INT)w;
		ar >> w;
		m_nPenWidth = (UINT)w;
		ar >> w;
		m_triPathMode = (BOOL) w;

		m_CTDNodes.Serialize(ar);
		
		ar >> w;
		n = (int) w;
		for (i=0; i<n; i++)
		{
			tempLink.Serialize(ar);
			m_CTDEdges.Add(tempLink);
		}
		
		m_CTDConstrainedEdges.Serialize(ar);
	}
}

/////////////////////////////////////////////////////////////////////////////
// CTriangDoc diagnostics

#ifdef _DEBUG
void CTriangDoc::AssertValid() const
{
	CDocument::AssertValid();
}

void CTriangDoc::Dump(CDumpContext& dc) const
{
	CDocument::Dump(dc);
}
#endif //_DEBUG

/////////////////////////////////////////////////////////////////////////////
// CTriangDoc commands

// Triangulation methods

/*	void Triangulate
 *	Wrapper code for chosing which triangulation algorithm to run.
 */
void CTriangDoc::Triangulate()
{
	// All links and paths are removed from memory
	m_CTDEdges.RemoveAll();
	m_CTDPath.Empty();

	DeletePathArrays();

	if (m_algorithm == 1)
	{
		DelaunayTriangulation(m_CTDNodes);
		CleanUpEdges();
	}

	if (m_algorithm == 2)
	{
		DelaunayTriangulationConstrained();
		// CleanUpEdges();
	}

	if (m_algorithm == 3)
	{
		OtectomyTriangulation(m_CTDNodes);
	}

	if (m_algorithm == 4)
	{
		OtectomyTriangulationConstrained(m_CTDNodes);
	}

	if (m_algorithm == 5)
	{
		CompleteGraph(m_CTDNodes);
		GreedyTriangulation(m_CTDNodes);
	}

	if (m_algorithm == 6)
	{
		CompleteGraph(m_CTDNodes);
		GreedyTriangulationConstrained();
	}

	if (m_algorithm == 7)
	{
		VisibilityGraph(m_CTDNodes);
		CleanUpEdges();
	}


	SetModifiedFlag();
	UpdateAllViews( NULL );
	return;
}

// Delaunay Triangulation methods

/*	void DelaunayTriangulation
 *	Produces the array of edges which produce a delaunay triangulation
 */
void CTriangDoc::DelaunayTriangulation(CNodeArray points)
{
	BOOL pointFree;
	int i,j,k,l;
	int n = points.GetArraySize();
	CCircle c;

	for (i = 0; i < n-2; i++)
	{
		for (j = i+1; j< n-1; j++)
		{
			if (j != i)
			{
				for (k = j+1; k<n; k++)
				{
					if (k != i && k != j)
					{
						// go through each node and create a circle
						c.CircumCircle(points[i], points[j], points[k]);

						pointFree = TRUE;
						for (l = 0; l < n; l++)
							if ( l != i && l != j && l != k)
							{
								// if the node is in the circle then stop
								if(c.Inside(points[l]))
								{
									pointFree = FALSE;
									break;
								}
							}
					

						// if none of the nodes in the triangulation
						// are in the circle then a triangle can be
						// added to the document.  The separate edges
						// are added to the edge/link array.
						if (pointFree)
						{
								CLink pLinkItem1;
								CLink pLinkItem2;
								CLink pLinkItem3;
		
								pLinkItem1.Add(points[i]);
								pLinkItem1.Add(points[j]);
		
								pLinkItem2.Add(points[j]);
								pLinkItem2.Add(points[k]);
	
								pLinkItem3.Add(points[i]);
								pLinkItem3.Add(points[k]); 

								m_CTDEdges.Add( pLinkItem1 );
								m_CTDEdges.Add( pLinkItem2 );
								m_CTDEdges.Add( pLinkItem3 );
						
						}
					}
				}
			}
		}
	}
}

/*	void DelaunayTriangulationConstrained
 *	Produces the array of edges which produce a constrained delaunay triangulation
 */
void CTriangDoc::DelaunayTriangulationConstrained()
{
	int i;

	BOOL linesCross;
	BOOL inEdges;
	
	CLink tempLink;
	CConstrainedLink* tempConstrLink;
	CNodeArray upper;
	CNodeArray lower;

	// get the delaunay triangulation and clean up the edges
	DelaunayTriangulation(m_CTDNodes);
	CleanUpEdges();

	POSITION posConstr = m_CTDConstrainedEdges.GetHeadPosition();

	while (posConstr != NULL)
	{
		// check to see if the constrained edge is in the array
		// edge already.  If so then nothing needs to be done
		tempConstrLink = m_CTDConstrainedEdges.GetNext(posConstr);
		inEdges = ConstrainedExistsInEdges(tempConstrLink);

		if(inEdges == FALSE)
		{
			for(i=0;i<=m_CTDEdges.GetUpperBound();i++)
			{
				tempLink = m_CTDEdges[i];

				// check to see if there are lines cross the constrained edge
				linesCross = Intersect(tempConstrLink->GetAt(0), tempConstrLink->GetAt(1), tempLink[0], tempLink[1]);

				// if so then find out which nodes are above the line, and which
				// ones are below. 
				if (linesCross)
				{
					if (Left(tempConstrLink->GetAt(0), tempConstrLink->GetAt(1), tempLink[0]))
					{
						upper.Add(tempLink[0]);
						lower.Add(tempLink[1]);
					}
					else if (Left(tempConstrLink->GetAt(0), tempConstrLink->GetAt(1), tempLink[1]))
					{
						upper.Add(tempLink[1]);
						lower.Add(tempLink[0]);
					}

					// remove the crossed edge
					m_CTDEdges.RemoveAt(i);
					i--;
				}
			}

			// add the end points to both arrays
			upper.Add(tempConstrLink->GetAt(0));
			upper.Add(tempConstrLink->GetAt(1));
			lower.Add(tempConstrLink->GetAt(0));
			lower.Add(tempConstrLink->GetAt(1));

			// clean up for duplicate nodes
			upper.CleanUpNodes();
			lower.CleanUpNodes();

			// add the constrained link to the array
			// for shortest path purposes
			m_CTDEdges.Add(*tempConstrLink);

			// triangulate the upper and lower halves
			// of the constrained edge.
			if (upper.GetArraySize() >= 2)
				DelaunayTriangulation(upper);
			if (lower.GetArraySize() >= 2)
				DelaunayTriangulation(lower);

			// prepare the arrays for the next constrained edge
			upper.Empty();
			lower.Empty();
		}
	}
}

/* Greedy Triangulation
 *	Produces the array of edges which produce a greedy triangulation
 */
void CTriangDoc::GreedyTriangulation(CNodeArray points)
{
	// float distance;
	int i,j;
	int n = points.GetArraySize();
	
	CArray<CLink, CLink> orderedLinks;
	CLink tempLink;
	CNode tempNode1, tempNode2;
	BOOL edgesIntersect = FALSE;

	n = m_CTDEdges.GetSize();

	// sort the edges
	Quicksort(0,(n-1));

	for (i=0; i < n; i++)
	{
		for (j=i; j >= 0; j--)
		{
			edgesIntersect = Intersect( m_CTDEdges[i][0],m_CTDEdges[i][1], m_CTDEdges[j][0], m_CTDEdges[j][1]);

			if (edgesIntersect)
			{
				m_CTDEdges.RemoveAt(i);
				n = m_CTDEdges.GetSize();
				i--;
			}
		}
	}
}

/* Greedy Triangulation
 *	Produces the array of edges which produce a constrained greedy triangulation
 */
void CTriangDoc::GreedyTriangulationConstrained()
{
	int i;
		
	CLink tempLink;
	CConstrainedLink* tempConstrLink;
	CNodeArray upper;
	CNodeArray lower;

	BOOL linesCross, inEdges;

	GreedyTriangulation(m_CTDNodes);
	CleanUpEdges();
	POSITION posConstr = m_CTDConstrainedEdges.GetHeadPosition();

	while (posConstr != NULL)
	{
		// check to see if the constrained edge is in the array
		// edge already.  If so then nothing needs to be done
		tempConstrLink = m_CTDConstrainedEdges.GetNext(posConstr);
		inEdges = ConstrainedExistsInEdges(tempConstrLink);

		if(inEdges == FALSE)
		{
			for(i=0;i<=m_CTDEdges.GetUpperBound();i++)
			{
				tempLink = m_CTDEdges[i];

				// check to see if there are lines cross the constrained edge
				linesCross = Intersect(tempConstrLink->GetAt(0), tempConstrLink->GetAt(1), tempLink[0], tempLink[1]);

				// if so then find out which nodes are above the line, and which
				// ones are below. 
				if (linesCross)
				{
					if (Left(tempConstrLink->GetAt(0), tempConstrLink->GetAt(1), tempLink[0]))
					{
						upper.Add(tempLink[0]);
						lower.Add(tempLink[1]);
					}
					else if (Left(tempConstrLink->GetAt(0), tempConstrLink->GetAt(1), tempLink[1]))
					{
						upper.Add(tempLink[1]);
						lower.Add(tempLink[0]);
					}

					// remove the crossed edge
					m_CTDEdges.RemoveAt(i);
					i--;
				}
			}

			// add the end points to both arrays
			upper.Add(tempConstrLink->GetAt(0));
			upper.Add(tempConstrLink->GetAt(1));
			lower.Add(tempConstrLink->GetAt(0));
			lower.Add(tempConstrLink->GetAt(1));

			// clean up for duplicate nodes
			upper.CleanUpNodes();
			lower.CleanUpNodes();

			// add the constrained link to the array
			// for shortest path purposes
			m_CTDEdges.Add(*tempConstrLink);

			// triangulate the upper and lower halves
			// of the constrained edge.
			if (upper.GetArraySize() >= 2)
			{
				CompleteGraph(upper);
				GreedyTriangulation(upper);
			}
			if (lower.GetArraySize() >= 2)
			{
				CompleteGraph(lower);
				GreedyTriangulation(lower);
			}
			// prepare the arrays for the next constrained edge
			upper.Empty();
			lower.Empty();
		}
	}
}

/* Quicksort
 *	Quicksorts the array of edges
 */
void CTriangDoc::Quicksort(int first, int last) 
{
    int pivotIndex; /* index of the element separating the two sub-arrays*/
    if (last > first) 
	{  /* More than one element to be sorted?*/
        pivotIndex = Partition(first, last);
        Quicksort(first, pivotIndex - 1);
        Quicksort(pivotIndex + 1, last);    
	}
}

/* Partition
 *	Helper method used with the Quicksort.  It partitions the array and 
 *	uses a pivit node to sort.
 */
int CTriangDoc::Partition(int first, int last) 
{
    int pivotIndex, top, i; 
	CLink pivot, temp;

    /* Choose a pivot: select a random index between first and last.*/
    i = rand() % (last - first + 1) + first;
    
	/* Put the pivot first, remember pivot, initialise ready for loop.*/
    pivot = m_CTDEdges[i];                     /* remember the pivot */
    temp = m_CTDEdges[first];
	m_CTDEdges[i] = temp;    
	m_CTDEdges[first] = pivot;                 /* pivot now first */
    
	pivotIndex = first;    
	top = last;                       
    
	while (top > pivotIndex) 
	{   /* Still unknown elements */
        /* top indicates the highest unknown element */
      
		if (m_CTDEdges[top].m_weight >= pivot.m_weight) 
		{
            top--;              /* where it belongs, count as >=*/
        
		} else {
			m_CTDEdges[pivotIndex] = m_CTDEdges[top];      /* shift down */
			temp = m_CTDEdges[pivotIndex + 1];
            m_CTDEdges[top] = temp;/*shift displaced element up*/
            m_CTDEdges[pivotIndex + 1] = pivot;   /* Put pivot back */
            pivotIndex++;            /* Alter record of pivot location*/        
		}

	}
	return pivotIndex;
}

// Triangulation by Otectomy methods
/*	void OtectomyTriangulation
 *	Wrapper code to create the perimeter of the polygon being triangulated.
 */
void CTriangDoc::OtectomyTriangulation(CNodeArray points)
{
	int n,i,j;
	
	CLink* tempLink;
	CNode aNode;
	CNode bNode;
	CPoint aPoint, bPoint;

	n = points.GetArraySize();
	
	// Create edges based on the nodes input in order.
	// This builds the perimeter of the object being 
	// triangulated.
	for (i=0; i<n-1; i++)
	{
		j = i+1;

		aNode = points[i];
		bNode = points[j];
		tempLink = new CLink;
		tempLink->Add(aNode);
		tempLink->Add(bNode);
		m_CTDEdges.Add(*tempLink);
	}

	aNode = points[0];
	bNode = points[n-1];
	tempLink = new CLink;
	tempLink->Add(aNode);
	tempLink->Add(bNode);
	m_CTDEdges.Add(*tempLink);

	// recursively triangulate
	OtectomyTriangulationRecursive(n, points);	
}

/*	void OtectomyTriangulationRecursive
 *	Produces the array of edges which produce a triangulation by otectomy
 */
void CTriangDoc::OtectomyTriangulationRecursive(int n, CNodeArray points)
{
	CNode aNode, bNode, cNode, dNode;
	CLink tempLink;

	int i, j, k;

	if (n>3)
		for (i=0; i<n; i++)
		{
			j = (i+1) % n;
			k = (i+2) % n;
			
			// is the edge an array compared to the diagonal,
			// if so then add an edge.
			if (Diagonal( i,k,&points))
			{
				aNode = points[i];
				bNode = points[k];

				tempLink.Add(aNode);
				tempLink.Add(bNode);
				m_CTDEdges.Add(tempLink);

				ClipEar(j,n,&points);
				OtectomyTriangulationRecursive(n-1, points);
				break;
			}
		}
}

/*	void OtectomyTriangulationConstrained
 *	Triangulate the nodes by Otectomy, find the constrained 
 *	edges and triangulate the nodes above and below the 
 *	constrained edge.
 */
void CTriangDoc::OtectomyTriangulationConstrained(CNodeArray points)
{
	BOOL linesCross;
	int n;

	CLink tempLink;
	CConstrainedLink* tempConstrLink;
	CNodeArray upper;
	CNodeArray lower;

	OtectomyTriangulation(m_CTDNodes);
	CleanUpEdges();

	n = points.GetArraySize();

	POSITION posConstr = m_CTDConstrainedEdges.GetHeadPosition();

	while (posConstr != NULL)
	{
		tempConstrLink = m_CTDConstrainedEdges.GetNext(posConstr);

		for(int i=0;i<=m_CTDEdges.GetUpperBound();i++)
		{
			tempLink = m_CTDEdges[i];
			linesCross = Intersect(tempConstrLink->GetAt(0), tempConstrLink->GetAt(1), tempLink[0], tempLink[1]);

			if (linesCross)
			{
				if (Left(tempConstrLink->GetAt(0), tempConstrLink->GetAt(1), tempLink[0]))
				{
					upper.Add(tempLink[0]);
					lower.Add(tempLink[1]);
				}
				else if (Left(tempConstrLink->GetAt(0), tempConstrLink->GetAt(1), tempLink[1]))
				{
					upper.Add(tempLink[1]);
					lower.Add(tempLink[0]);
				}

				m_CTDEdges.RemoveAt(i);
				i--;
			}
		}
		upper.Add(tempConstrLink->GetAt(0));
		upper.Add(tempConstrLink->GetAt(1));
		lower.Add(tempConstrLink->GetAt(0));
		lower.Add(tempConstrLink->GetAt(1));

		upper.CleanUpNodes();
		lower.CleanUpNodes();
		m_CTDEdges.Add(*tempConstrLink);

		if (upper.GetArraySize() >= 2)
			OtectomyTriangulationRecursive(upper.GetArraySize(), upper);
		if (lower.GetArraySize() >= 2)
			OtectomyTriangulationRecursive(lower.GetArraySize(), lower);

		upper.Empty();
		lower.Empty();

	}
}


/*	void VisibilityGraph
 *	Finds the Visibility Graph by connecting every node to every other
 *	and then deleting edges that cross over constrained edges.
 */
void CTriangDoc::VisibilityGraph(CNodeArray points)
{
	int i;

	CLink tempLink;
	CConstrainedLink* tempConstrLink;

	BOOL linesCross;

	CompleteGraph(points);

	POSITION posConstr = m_CTDConstrainedEdges.GetHeadPosition();

	while (posConstr != NULL)
	{
		// check to see if the constrained edge is in the array
		// edge already.  If so then nothing needs to be done
		tempConstrLink = m_CTDConstrainedEdges.GetNext(posConstr);

		for(i=0;i<=m_CTDEdges.GetUpperBound();i++)
		{
			tempLink = m_CTDEdges[i];

			linesCross = Intersect(tempConstrLink->GetAt(0), tempConstrLink->GetAt(1), tempLink[0], tempLink[1]);

			// if so then find out which nodes are above the line, and which
			// ones are below. 
			if (linesCross)
			{
				// remove the crossed edge
				m_CTDEdges.RemoveAt(i);
				i--;
			}
		}
	}
}


/*	void CompleteGraph
 *	Finds the Complete Graph by connecting every node to every other.
 */
void CTriangDoc::CompleteGraph(CNodeArray points)
{
	float distance;
	int i,j;
	int n = points.GetArraySize();
	
	CLink tempLink;

	for (i = 0; i < n; i++)
	{
		for (j=(n-1); j >= i ; j--)
		{
			distance = points[i].Distance(points[j]);
			if (distance != 0)
			{
				CLink tempLink;
				tempLink.Add(points[i]);
				tempLink.Add(points[j]);
				m_CTDEdges.Add(tempLink);
			}
	
		}
	}
}

void CTriangDoc::SpanningRatio()
{
	float max, temp;
	int i,j;
	CSpanningDlg dlg;
		
	max = 0.0f;

	if(!m_arraysAllocated)
		FindShortestPaths();

	float** ShortestCost;
	ShortestCost = new float*[m_arraySize];
	for(i=0; i<m_arraySize; i++)
	{
		ShortestCost[i] = new float[m_arraySize];	
	}

	for(i=0; i<m_arraySize; i++)
	{
		for(j=0; j<m_arraySize; j++)
		{
			if (m_CTDShortCostArray[i][j] == 32768)
			{
				ShortestCost[i][j]=0.0f;
			} else {
				ShortestCost[i][j] = m_CTDShortCostArray[i][j];
			}
		}
	}

	VisibilityGraph(m_CTDNodes);
	FindShortestPaths();

	for(i=0;i<m_arraySize;i++)
	{
		for(j=0;j<m_arraySize;j++)
		{	
			if (i != j)
			{
				temp = ShortestCost[i][j]/m_CTDShortCostArray[i][j];
				if (temp>=max)
					max = temp;
			}
		}
	}

//	Triangulate();

	dlg.m_measureSR = max;
	dlg.DoModal();
//	FindShortestPaths();

	for(i=0; i<m_arraySize; i++)
	{
		delete [] ShortestCost[i];
	}
	delete [] ShortestCost;
}

// Shortest Path Methods
/*	void FindShortestPaths
 *	Figures out the shortest paths from one node to end nodes
 */
void CTriangDoc::FindShortestPaths()
{
	int m = m_CTDEdges.GetSize();
	int i,j,k;

	CLink tempLink;
	CNode tempNodeA, tempNodeB;

	// delete the arrays associated with the previous shortest path
	DeletePathArrays();

	m_arraySize = m_CTDNodes.GetArraySize();
	m_arraysAllocated = TRUE;
	m_CTDPathArray = new int*[m_arraySize];
	m_CTDShortCostArray = new float*[m_arraySize];
	m_CTDCostArray = new float*[m_arraySize];
 
	for(i=0; i<m_arraySize; i++)
	{
		m_CTDPathArray[i] = new int[m_arraySize];
		m_CTDShortCostArray[i] = new float[m_arraySize];	
		m_CTDCostArray[i] = new float[m_arraySize];
	}

	for (i = 0; i<m_arraySize; i++)
		for (j = 0; j<m_arraySize; j++)
			m_CTDCostArray[i][j] = 0.0f;

	// Go through all of the edges and calculate the cost of the edges
/*	for (i = 0; i<m_arraySize; i++)
		for (j = 0; j<m_arraySize; j++)
			for (k=0; k<m; k++)
			{
				tempLink = m_CTDEdges[k];
				tempNodeA = tempLink[0];
				tempNodeB = tempLink[1];

				if ((tempNodeA == m_CTDNodes[i]) 
					&& (tempNodeB == m_CTDNodes[j]) )
					m_CTDCostArray[i][j] = tempLink.m_weight;
				else if ((tempNodeB == m_CTDNodes[i]) 
					&& (tempNodeA == m_CTDNodes[j]) )
					m_CTDCostArray[i][j] = tempLink.m_weight;
		}
*/
	
	for (i=0; i<m ;i++)
	{
		tempLink = m_CTDEdges[i];
		j = tempLink[0].GetNodeId();
		k = tempLink[1].GetNodeId();

		m_CTDCostArray[j][k] = tempLink.m_weight;
		m_CTDCostArray[k][j] = tempLink.m_weight;
	}


	for (i = 0; i<m_arraySize; i++)
	{
		for (j = 0; j<m_arraySize; j++)
		{
			if (m_CTDCostArray[i][j] == 0)
			{
				m_CTDShortCostArray[i][j] = 32768.0f;
			} else {
				m_CTDShortCostArray[i][j] = m_CTDCostArray[i][j];
			}

			m_CTDPathArray[i][j] = -1;
		}
	}

	for (i = 0; i<m_arraySize; i++)
		m_CTDShortCostArray[i][i] = 0.0f;

	for (k = 0; k<m_arraySize; k++)
	{
		for (i = 0; i<m_arraySize; i++)
		{
			for (j = 0; j<m_arraySize; j++)
			{
				if ((m_CTDShortCostArray[i][k]+m_CTDShortCostArray[k][j]) < m_CTDShortCostArray[i][j])
				{
					m_CTDShortCostArray[i][j] = m_CTDShortCostArray[i][k] + m_CTDShortCostArray[k][j];
					m_CTDPathArray[i][j] = k;
				}
			}
		}
	}
}

/*	void Path taking in two start nodes
 *	Wrapper code for finding the shortest path from a start point 
 *	to an end point.
 *	Converts the nodes into the point representation.
 */
void CTriangDoc::Path(CNode start, CNode end)
{
	CPoint startPoint, endPoint;
	startPoint = start.GetNodePoint();
	endPoint = end.GetNodePoint();
	
	Path(startPoint, endPoint);
}

/*	void Path taking in two start points
 *	Wrapper code for finding the shortest path from a start point 
 *	to an end point.
 *	Converts the points into the integer representation with respect
 *	to an array of nodes.
 */
void CTriangDoc::Path(CPoint startPoint, CPoint endPoint)
{
	int startIndex, endIndex;
	int n = m_CTDNodes.GetArraySize();

	m_CTDPath.Empty();

	for (int i = 0; i<n; i++)
	{
		if(m_CTDNodes[i].GetNodePoint() == startPoint)
			startIndex = i;

		if(m_CTDNodes[i].GetNodePoint() == endPoint)
			endIndex = i;
	}
	
	Path(startIndex, endIndex);
}

/*	void Path taking in two start points
 *	Folllows the path matrix to find the shortest path from start to end.
 */
void CTriangDoc::Path(int start, int end)
{
	int i,j,k,n;

	m_CTDPath.Add(m_CTDNodes[start]);
	k= m_CTDPathArray[start][end];
	n = m_CTDNodes.GetArraySize();

	for (i=0; i<n; i++)
		for (j = 0; j<n; j++)
		{
			if (m_CTDShortCostArray[i][j] == 32768)
			{
				m_CTDShortCostArray[i][j] = 0.0f;
			}
		}

	if (k != -1)
	{
		Path(start,k);
		m_CTDPath.Add(m_CTDNodes[k]);
		Path(k,end);
	}

	m_CTDPath.Add(m_CTDNodes[end]);
}

/*	void ShowDistance
 *	Calculates the distance for the straight line, and shortest path,
 *	calls the dialog box for distance and displays the appropriate 
 *	information.
 */
void CTriangDoc::ShowDistance()
{
	int startIndex, endIndex;

	CDistanceDlg dlg;
	dlg.m_measureSL = m_CTDEndNode.Distance(m_CTDStartNode);;

	startIndex = m_CTDNodes.GetSubscript(m_CTDStartNode);
	endIndex = m_CTDNodes.GetSubscript(m_CTDEndNode);

	dlg.m_measureUE = m_CTDShortCostArray[startIndex][endIndex];
	UpdateAllViews(NULL);
	dlg.DoModal();
}

// Support methods for Triangulation by Otectomy

/*	int Area2
 *	Returns the area of a triangle described by three passed in nodes
 */
int CTriangDoc::Area2(CNode aNode, CNode bNode, CNode cNode)
{
	int result;
	CPoint aPoint, bPoint, cPoint;


	aPoint = aNode.GetNodePoint();
	bPoint = bNode.GetNodePoint();
	cPoint = cNode.GetNodePoint();

	result = aPoint.x * bPoint.y - aPoint.y * bPoint.x + aPoint.y * cPoint.x - aPoint.x * cPoint.y + bPoint.x * cPoint.y - cPoint.x * bPoint.y;
	return result;
}

/*	int Area2
 *	Returns the area of a polygon described by the array of nodes
 *	defined in the instance of the document
 */
int CTriangDoc::AreaPoly2()
{
	int i, sum = 0;

	for (i=1; i<(m_CTDNodes.GetArraySize())-1; i++)
		sum += Area2(m_CTDNodes[0],m_CTDNodes[i],m_CTDNodes[i+1]);
	return sum;
}

/*	BOOL Between
 *	This method returns true if cNode is in between aNode and bNode.
 *	It returns false otherwise.
 */
BOOL CTriangDoc::Between( CNode aNode, CNode bNode, CNode cNode)
{

	CPoint a,b,c;

	a = aNode.GetNodePoint();
	b = bNode.GetNodePoint();
	c = cNode.GetNodePoint();

	if (! Collinear( aNode, bNode, cNode ) )
		return FALSE;

	if ((a == b) || (b == c) || (a == c))
		return FALSE;

	if (a.x != b.x)
		return ((a.x <= c.x) &&
				(c.x <= b.x)) ||
			   ((a.x >= c.x) &&
			    (c.x >= b.x));
	else
		return ((a.y <= c.y) &&
				(c.y <= b.y)) ||
			   ((a.y >= c.y) &&
			    (c.y >= b.y));
}

/*	BOOL Collinear
 *	Returns whether or not if cNode is collinear on the 
 *	line from aNode to bNode
 */
BOOL CTriangDoc::Collinear(CNode aNode, CNode bNode, CNode cNode)
{
	return (Area2(aNode, bNode, cNode) == 0);
}

/*	void ClipEar: 
 *	Clips nodes down by one from i to k.
 *  Used by the triangulation by otectomy algorithm.
 */
void CTriangDoc::ClipEar( int i, int n, CNodeArray* points )
{
	int k;
	CNode aNode;

	for(k=i; k<n-1;k++)
	{
		aNode = points->GetAt(k+1);
		points->SetAt(k, aNode);
	}
}

/*	BOOL Diagonal:
 *	Returns true if the edge defined by the passed in subscripts is 
 *	a proper internal diagonal of the polygon defined by the node array.
 */
BOOL CTriangDoc::Diagonal(int i, int j, CNodeArray* points)
{
	return InCone(i,j,points) && Diagonalie(i,j,points);
}


/*	BOOL Diagonalie:
 *	Returns true if the nodes at the passed in subscripts form a proper 
 *	internal or external diagonal of the passed in node array
 */
BOOL CTriangDoc::Diagonalie( int i, int j, CNodeArray* points)
{
	int k, l;
	int n = points->GetArraySize();

	for (k=0; k<n; k++)
	{
		l = (k+1) % n;
		if ( !( (k == i ) || (l == i) || (k == j) || (l == j) ))
			if ( Intersect( points->GetAt(i), points->GetAt(j), points->GetAt(k), points->GetAt(l) ))
				return FALSE;
	}
	return TRUE;
}

/*	BOOL InCone
 *	Returns true if and only if the diagonal described by 
 *	the passed in subscripts is internal to the polygon defined 
 *	by the node array
 */
BOOL CTriangDoc::InCone( int i, int j, CNodeArray* points)
{
	int k,l;
	int n = points->GetArraySize();
	
	k = (i + 1) % n;
	l = (i + n - 1) % n;

	if (LeftOn( points->GetAt(l), points->GetAt(i), points->GetAt(k) ))
		return Left( points->GetAt(i), points->GetAt(j), points->GetAt(l)) &&  Left( points->GetAt(j), points->GetAt(i), points->GetAt(k));
	else
		return !(Left( points->GetAt(i), points->GetAt(j), points->GetAt(k)) &&  Left( points->GetAt(j), points->GetAt(i), points->GetAt(l)));
}

/*	BOOL Intersect
 *	Determines if two lines defined by aNode and bNode, and cNode and dNode
 *	intersect properly or improperly.
 */
BOOL CTriangDoc::Intersect( CNode aNode, CNode bNode, CNode cNode, CNode dNode)
{
	if (IntersectProp(aNode, bNode, cNode, dNode))
		return TRUE;
	else if (	Between (aNode, bNode, cNode) ||
				Between (aNode, bNode, dNode) ||
				Between (cNode, dNode, aNode) ||
				Between (cNode, dNode, bNode) 
			)
			return TRUE;
	else
		return FALSE;
}


/*	BOOL IntersectProp
 *	Determines if two lines defined by aNode and bNode, and cNode and dNode
 *	intersec properly - that point must be interior to both line segments.
 */
BOOL CTriangDoc::IntersectProp (CNode aNode, CNode bNode, CNode cNode, CNode dNode)
{
	if (
		Collinear(aNode,bNode,cNode) ||
		Collinear(aNode,bNode,dNode) ||
		Collinear(cNode,dNode,aNode) ||
		Collinear(cNode,dNode,bNode)
		)
		return FALSE;

	return 
		Xor( Left(aNode,bNode,cNode), Left(aNode,bNode,dNode) ) && Xor(Left(cNode,dNode,aNode), Left(cNode,dNode,bNode));
}

/*	BOOL Left
 *	Determines if a node is left of an edge defined by aNode and bNode.
 */
BOOL CTriangDoc::Left(CNode aNode, CNode bNode, CNode cNode)
{
	int result;
	result = Area2(aNode, bNode, cNode);
	return (result > 0);
}

/*	BOOL LeftOn
 *	Determines if a node is left of or on an edge defined by aNode and bNode.
 */
BOOL CTriangDoc::LeftOn(CNode aNode, CNode bNode, CNode cNode)
{
	return (Area2(aNode, bNode, cNode) >= 0);
}

/*	BOOL Xor
 *	Exclusive Or method.
 */
BOOL CTriangDoc::Xor( BOOL x, BOOL y)
{
	return !x ^ !y;
}


// CTriangDoc methods

/*	void CleanUpEdges: 
 *	Cleans up the array of edges from having duplicate entries.  
 *	This happens after certain algorithms run
 */
void CTriangDoc::CleanUpEdges()
{
	CNode tempNode1, tempNode2;

	int number = 0;

	for(int i=0; i < m_CTDEdges.GetSize(); i++)
	{
		number = FindEdgeLinks(m_CTDEdges[i][0], m_CTDEdges[i][1]);
		while (number != 1)
		{
			for(int j=0; j <= m_CTDEdges.GetUpperBound(); j++)
			{
				tempNode1 = m_CTDEdges[j][0];
				tempNode2 = m_CTDEdges[j][1];


				if (((tempNode1== m_CTDEdges[i][0]) && (tempNode2 == m_CTDEdges[j][1]))
				|| ((tempNode1 == m_CTDEdges[j][1]) && (tempNode2 == m_CTDEdges[i][0])))
			
				{
					m_CTDEdges.RemoveAt(i);
					number--;
					break;
				}
			}
		}
	}
}

/*	BOOL ConstrainedExistsInEdges
 *	Returns whether or not a constrained link that is passed in
 *	is in the array of edges.
 */
BOOL CTriangDoc::ConstrainedExistsInEdges(CConstrainedLink* aLink)
{
	int i;

	CLink tempLink;
	CNode tempNodeA;
	CNode tempNodeB;

	CNode ConstNodeA;
	CNode ConstNodeB;

	ConstNodeA = aLink->GetAt(0);
	ConstNodeB = aLink->GetAt(1);

	for(i=0; i <= m_CTDEdges.GetUpperBound(); i++)
	{
		tempLink = m_CTDEdges[i];
		tempNodeA = tempLink[0];
		tempNodeB = tempLink[1];

		// if either node in the edge is equal to either node in 
		// the constrained edge, then return TRUE
		if (((tempNodeA == ConstNodeA) || (tempNodeA== ConstNodeB))
			&& ((tempNodeB == ConstNodeB) || (tempNodeB == ConstNodeA)))
		{
			return TRUE;
		}
	}
	return FALSE;
}

/*	int FindEdgeLinks
 *	Finds the number of edge links defined by two passed in nodes
 */
int CTriangDoc::FindEdgeLinks(CNode aNode, CNode bNode)
{
	int result, i;
	
	CLink tempLink;
	CNode tempNode1, tempNode2;

	result = 0;

	for(i=0; i <= m_CTDEdges.GetUpperBound(); i++)
	{
		tempLink = m_CTDEdges[i];
		tempNode1 = tempLink[0];
		tempNode2 = tempLink[1];
		if (((tempNode1 == aNode) && (tempNode2 == bNode))
		|| ((tempNode1 == bNode) && (tempNode2 == aNode)))
			result++;
	}
	return result;
}


/*	int FindConstrainedEdgeLinks
 *	Finds the number of constrained edge links defined by two passed in nodes
 */
int CTriangDoc::FindConstrainedEdgeLinks(CNode aNode, CNode bNode)
{
	int result; 
	POSITION pos;	
	CConstrainedLink* tempLink;
	CNode tempNode1, tempNode2;

	result=0;
	pos = m_CTDConstrainedEdges.GetHeadPosition();

	while (pos != NULL)
	{
		tempLink = m_CTDConstrainedEdges.GetNext(pos);
		tempNode1 = tempLink->GetAt(0);
		tempNode2 = tempLink->GetAt(1);
		if (((tempNode1 == aNode) && (tempNode2 == bNode))
		|| ((tempNode1 == bNode) && (tempNode2 == aNode)))
			result++;
	}
	return result;
}

// Member variable methods
CNode* CTriangDoc::NewNode()
{
	CNode* pNode = new CNode();
	m_CTDNode.SetNodeId(pNode->GetNodeId());
	m_CTDNode.SetNodePoint(pNode->GetNodePoint());
	SetModifiedFlag();
	return pNode;
}

CNodeArray* CTriangDoc::NewArrayOfNodes()
{
	int i;

	CNodeArray* pArrayItem = new CNodeArray();
	
	for (i=0;i<pArrayItem->GetArraySize();i++)
	{
		m_CTDNodes.Add( pArrayItem->GetAt(i) );
	}

	SetModifiedFlag();
	return pArrayItem;
}

CLink* CTriangDoc::NewEdge()
{
	CLink* pEdgeItem = new CLink;
	SetModifiedFlag();
	return pEdgeItem;
}

CConstrainedLink* CTriangDoc::NewConstrainedEdge()
{
	CConstrainedLink* pEdgeItem = new CConstrainedLink;
	SetModifiedFlag();
	return pEdgeItem;
}

/*	void DeleteEdgeLinks
 *	Deletes a passed in link from the array of edges
 */
void CTriangDoc::DeleteEdgeLinks(CLink aLink)
{
	int i;

	CLink tempLink;
	CNode aNode, bNode;
	CNode tempNode1, tempNode2;
	
	aNode = aLink[0];
	bNode = aLink[1];
	
	for(i=0; i <= m_CTDEdges.GetUpperBound(); i++)
	{
		tempLink = m_CTDEdges[i];
		tempNode1 = tempLink[0];
		tempNode2 = tempLink[1];

		if (((tempNode1 == aNode) && (tempNode2 == bNode)) 
			|| ((tempNode2 == aNode) && (tempNode1 == bNode)))
		{
			m_CTDEdges.RemoveAt(i);
		}
	}
}

/*	void DeletePathArrays
 *	Used to delete the arrays associated with finding the shortest path
 */
void CTriangDoc::DeletePathArrays()
{
	int i;

	if (m_arraysAllocated)
	{
		for(i=0; i<m_arraySize; i++)
		{
			delete [] m_CTDPathArray[i];
			delete [] m_CTDShortCostArray[i];
			delete [] m_CTDCostArray[i];
		}
		delete [] m_CTDPathArray;
		delete [] m_CTDShortCostArray;
		delete [] m_CTDCostArray;

		m_arraysAllocated = FALSE;
	}
}

/*	void DeleteContents
 *	Used by windows applications and by the clear all handler
 *	to get rid of objects in memory.
 */
void CTriangDoc::DeleteContents() 
{
	while( !m_CTDConstrainedEdges.IsEmpty())
	{
		delete m_CTDConstrainedEdges.RemoveHead();
	}

	DeletePathArrays();

	m_CTDEdges.RemoveAll();
	m_CTDNodes.Empty();	
	m_CTDPath.Empty();
	m_triPathMode = TRUE;
	m_algorithm = 0;

	CDocument::DeleteContents();
}

// CTriangDoc methods
void CTriangDoc::InitDocument()
{
	m_nPenWidth = 2;
	m_penCur.CreatePen( PS_SOLID, m_nPenWidth, RGB(0,0,0) );
	m_sizeDoc = CSize(800,900);
	m_triPathMode = TRUE;
	m_arraysAllocated = FALSE;
	m_arraySize = 0;
}

/*	void OnOpenDocument
 *	Handler when a user opens a document
 */
BOOL CTriangDoc::OnOpenDocument(LPCTSTR lpszPathName) 
{
	if (!CDocument::OnOpenDocument(lpszPathName))
		return FALSE;
	
	InitDocument();
	
	return TRUE;
}

/*	void OnEditClearAll
 *	Handler when a user uses the Clear All option in the edit menu
 */
void CTriangDoc::OnEditClearAll() 
{
	DeleteContents();
	SetModifiedFlag();
	UpdateAllViews( NULL );
}


/*	void OnToolsTriangulatepoints
 *	Handler when a user selects triangulate points mode
 */
void CTriangDoc::OnToolsTriangulatepoints() 
{
	CTriangDlg dlg;

	if (dlg.DoModal() == IDOK)
	{
		m_algorithm = dlg.m_algorithm;
		Triangulate();
	}
}

/*	void OnUpdateEditClearAll
 *	Handler for activitating the clear all edit menu item
 */
void CTriangDoc::OnUpdateEditClearAll(CCmdUI* pCmdUI) 
{
	pCmdUI->Enable( !m_CTDConstrainedEdges.IsEmpty() );
	pCmdUI->Enable( !(m_CTDEdges.GetSize() > 0) );
	pCmdUI->Enable( !m_CTDNodes.IsEmpty() );
}

/*	void OnUpdateToolsTriangulatepoints
 *	Handler for activitating the triangulate point mode menu and toolbar item
 */
void CTriangDoc::OnUpdateToolsTriangulatepoints(CCmdUI* pCmdUI) 
{
	pCmdUI->Enable( !m_CTDConstrainedEdges.IsEmpty() );
	pCmdUI->Enable( !(m_CTDEdges.GetSize() > 0));
	pCmdUI->Enable( !m_CTDNodes.IsEmpty() );
}

/*	void OnUpdateToolsShortestPath
 *	Handler for activitating the shortest path mode menu item
 */
void CTriangDoc::OnUpdateToolsShortestPath(CCmdUI* pCmdUI) 
{
	// TODO: Add your command update UI handler code here
	pCmdUI->Enable( !m_CTDConstrainedEdges.IsEmpty() );
	pCmdUI->Enable( !(m_CTDEdges.GetSize() > 0) );
	pCmdUI->Enable( !m_CTDNodes.IsEmpty() );
	pCmdUI->SetCheck( !m_triPathMode );
}

/*	void OnUpdateToolsTriangulate
 *	Handler for activitating the triangulation mode menu item
 */
void CTriangDoc::OnUpdateToolsTriangulate(CCmdUI* pCmdUI) 
{
	pCmdUI->Enable( !m_CTDConstrainedEdges.IsEmpty() );
	pCmdUI->Enable( !(m_CTDEdges.GetSize() > 0) );
	pCmdUI->Enable( !m_CTDNodes.IsEmpty() );
	pCmdUI->SetCheck( m_triPathMode );
	DeletePathArrays();
}

/*	void OnUpdateToolsSpanningratio
 *	Handler for activitating the spanning ratio menu and toolbar item
 */
void CTriangDoc::OnUpdateToolsSpanningratio(CCmdUI* pCmdUI) 
{
	// TODO: Add your command update UI handler code here
	pCmdUI->Enable( !m_CTDConstrainedEdges.IsEmpty() );
	pCmdUI->Enable( !(m_CTDEdges.GetSize() > 0));
	pCmdUI->Enable( !m_CTDNodes.IsEmpty() );
	pCmdUI->Enable( m_algorithm > 0 );
}

/*	void OnToolsShortestPath
 *	Handler when a user selects shortest path mode
 */
void CTriangDoc::OnToolsShortestPath() 
{
	// TODO: Add your command handler code here
	m_triPathMode = FALSE;
}

/*	void OnToolsTriangulate
 *	Handler when a user selects triangulate path mode
 */
void CTriangDoc::OnToolsTriangulate() 
{
	// TODO: Add your command handler code here
	m_triPathMode = TRUE;
}

/*	void OnToolsSpanningratio
 *	Handler when a user selects spanning ratio
 */
void CTriangDoc::OnToolsSpanningratio() 
{
	// TODO: Add your command handler code here
	SpanningRatio();
}

/////////////////////////////////////////////////////////////////////////////
// CNode



// CNode Constructors
CNode::CNode()
{
	m_nodeID = 0;
}

CNode::CNode(CPoint nodePoint)
{
	m_nodeID = 0;
	m_nodePoint = nodePoint;
}


CNode::CNode(CPoint nodePoint, int nodeID)
{
	m_nodePoint = nodePoint;
	m_nodeID = nodeID;
}

CNode::CNode(const CNode &other)
{		
	m_nodeID = other.m_nodeID;
	m_nodePoint = other.m_nodePoint;
}

CNode::~CNode()
{
}


// CNode operators
void CNode::operator=(const CNode &other)
{
	m_nodeID = other.m_nodeID;
	m_nodePoint = other.m_nodePoint;
}

BOOL CNode::operator==(const CNode &other)
{
	return (m_nodePoint == other.m_nodePoint);
}


// CNode Set and Get methods
void CNode::SetNodeId(int nodeID)
{
	m_nodeID = nodeID;
}

int CNode::GetNodeId()
{
	return m_nodeID;
}


void CNode::SetNodePoint(CPoint nPoint)
{
	m_nodePoint = nPoint;
}

CPoint CNode::GetNodePoint()
{
	return m_nodePoint;
}

// CNode Drawing methods
BOOL CNode::DrawNode( CDC* pDC, BYTE r, BYTE g, BYTE b)
{
	// create the pen used to dra the node with the 
	// apropriate colour bytes set
	CPen penNode;
	if( !penNode.CreatePen(PS_SOLID, 2, RGB(r,g,b)))
		return FALSE;
	CPen* pOldPen = pDC->SelectObject( &penNode );

	// creates a 'crosshair' for a node point
	pDC->MoveTo( m_nodePoint );
	pDC->LineTo( m_nodePoint.x+5, m_nodePoint.y);
	pDC->LineTo( m_nodePoint.x-5, m_nodePoint.y);

	pDC->MoveTo( m_nodePoint );
	pDC->LineTo( m_nodePoint.x, m_nodePoint.y+5);
	pDC->LineTo( m_nodePoint.x, m_nodePoint.y-5);

	pDC->SelectObject( pOldPen );
	return TRUE;
	
}

// CNode Geometry methods

// Distance: Calculates the distance of the current node to another node
// returning a float
float CNode::Distance(CNode aNode)
{
	CPoint tempPoint;
	float dx, dy;
	double root;

	tempPoint = aNode.GetNodePoint();

	dx = (float) tempPoint.x - (float) m_nodePoint.x;
	dy = (float) tempPoint.y - (float) m_nodePoint.y;
	root = sqrt((double)(dx * dx + dy * dy));
	return (float)root;
}

// DistanceSq: Calculates the distance - squared - of the current node 
// to another node returning a float
float CNode::DistanceSq(CNode aNode)
{
	CPoint tempPoint;
	float dx, dy;
	
	tempPoint = aNode.GetNodePoint();

	dx = (float) tempPoint.x - (float) m_nodePoint.x;
	dy = (float) tempPoint.y - (float) m_nodePoint.y;

	return (float)(dx * dx + dy * dy);
}

/*	Serialize: 
 *	Used for outputting/inputting data to/from files
 */
IMPLEMENT_SERIAL( CNode, CObject, 1)
void CNode::Serialize( CArchive& ar )
{
	if(ar.IsStoring())
	{
		ar << (WORD)m_nodeID;
		ar << (WORD)m_nodePoint.x;
		ar << (WORD)m_nodePoint.y;
	}
	else 
	{
		WORD z;
		ar >> z;
		m_nodeID = (int)z;
		ar >> z;
		m_nodePoint.x = (int)z;
		ar >> z;
		m_nodePoint.y = (int)z;
	}
}

/////////////////////////////////////////////////////////////////////////////
// CVector


// CVector constructors and destructors
CVector::CVector()
{
	u = v = 0;
}

CVector::CVector(CNode aNode, CNode bNode)
{
	CPoint aPoint, bPoint;
	aPoint = aNode.GetNodePoint();
	bPoint = bNode.GetNodePoint();

	u = aPoint.x - bPoint.x;
	v = aPoint.y - bPoint.y;
}

CVector::CVector(int a, int b)
{
	u = a;
	v = b;
}


// CVector Set and Get methods
void CVector::SetRealPoints(CNode aNode, CNode bNode)
{
	CPoint aPoint, bPoint;

	aPoint = aNode.GetNodePoint();
	bPoint = bNode.GetNodePoint();
	
	u = bPoint.x - aPoint.x;
	v = bPoint.y - aPoint.y;
}

// CVector methods
/*	int DotProduct
 *	Returns the dot product of a vector
 */
int CVector::DotProduct(CVector a)
{
	return u * a.v - v * a.u; 
}

/*	int DotProduct
 *	Returns the dot product of a vector
 */
int CVector::DotProduct(CNode aNode, CNode bNode, CNode cNode)
{
	CPoint aPoint, bPoint, cPoint;
	int u1, u2, v1, v2;

	aPoint = aNode.GetNodePoint();
	bPoint = bNode.GetNodePoint();
	cPoint = cNode.GetNodePoint();

	u1 = bPoint.x - aPoint.x;
	v1 = bPoint.y - aPoint.y;
	u2 = cPoint.x - aPoint.x;
	v2 = cPoint.y - aPoint.y;

	return u1 * u2 + v1 * v2;
}

/*	int CrossProduct
 *	Returns the cross product of a vector
 */
int CVector::CrossProduct(CVector a)
{
	return u * a.v - v * a.u; 
}

/*	int CrossProduct
 *	Returns the cross product of a vector
 */
int CVector::CrossProduct(CNode aNode, CNode bNode, CNode cNode)
{
	CPoint aPoint, bPoint, cPoint;
	int u1, u2, v1, v2;

	aPoint = aNode.GetNodePoint();
	bPoint = bNode.GetNodePoint();
	cPoint = cNode.GetNodePoint();

	u1 = bPoint.x - aPoint.x;
	v1 = bPoint.y - aPoint.y;
	u2 = cPoint.x - aPoint.x;
	v2 = cPoint.y - aPoint.y;

	return u1 * v2 - v1 * u2;
}


/////////////////////////////////////////////////////////////////////////////
// CNodeArray

// CNode constructors and destructors
CNodeArray::CNodeArray()
{
	m_arrayID = 0;
}

CNodeArray::~CNodeArray()
{
	m_nodeArray.RemoveAll();
}

CNodeArray::CNodeArray(const CNodeArray &other)
{		
	m_arrayID = other.m_arrayID;
	m_nodeArray.Copy( other.m_nodeArray );
}

/*	Constructor with one passed in CNode
 *	This constructor adds a node to the array of nodes
 *	when a new CNodeArray is being created
 */
CNodeArray::CNodeArray(CNode aNode)
{
	aNode.SetNodeId(m_arrayID);
	m_nodeArray.Add(aNode);
	m_arrayID = 0;
}

// CNodeArray get and set methods
int CNodeArray::GetArrayId()
{
	return m_arrayID;
}

void CNodeArray::SetArrayId(int id)
{
	m_arrayID = id;
	return;
}

CNode CNodeArray::GetAt(int position)
{
	return m_nodeArray[position];
}


void CNodeArray::SetAt(int id, CNode aNode)
{
	m_nodeArray.SetAt(id, aNode);
	return;
}

const int CNodeArray::GetArraySize()
{
	return m_nodeArray.GetSize();
}

/*	int GetSubscript
 *	Gets subscript of the passed in node in the array.
 */
int CNodeArray::GetSubscript(CNode aNode)
{
	int result = 0;

	for(int i=0; i < m_nodeArray.GetSize(); i++)
	{
		if (m_nodeArray[i] == aNode)
			return i;
	}
	return -1;
}

// CNodeArray operators
void CNodeArray::operator=(const CNodeArray &other)
{
	m_arrayID = other.m_arrayID;
	m_nodeArray.Copy(other.m_nodeArray);
}

CNode &CNodeArray::operator[](int index)
{
	static CNode ret;

	if ((index >= 0) && (index < m_nodeArray.GetSize()))
		return m_nodeArray[index];
	return ret;
}

// CNodeArray methods
BOOL CNodeArray::IsEmpty()
{
	if ( m_nodeArray.GetSize() > 0 )
		return FALSE;
	return TRUE;
}

/*	void Empty
 *	Deletes all nodes from the node array
 */
void CNodeArray::Empty()
{
	m_nodeArray.RemoveAll();
	m_arrayID = 0;
	return;
}

/*	void Add
 *	This method adds a node to the array of nodes.  
 */
void CNodeArray::Add(CNode aNode)
{
	aNode.SetNodeId(m_nodeArray.GetSize());
	m_nodeArray.Add(aNode);
	m_arrayID = 0;
}

void CNodeArray::RemoveAt(int pos)
{	
	m_nodeArray.RemoveAt(pos);
}


/*	CleanUpNodes: 
 *	Cleans up the array of nodes from having duplicate entries.  
 *	This happens after certain algorithms run
 */
void CNodeArray::CleanUpNodes()
{
	int i,j;
	int number = 0;

	// go through the nodes
	for(i=0; i < m_nodeArray.GetSize(); i++)
	{
		// find the number of nodes with that node
		number = FindTotalNodes(m_nodeArray[i]);

		while (number >= 2)
		{
			for(j=0; j <= m_nodeArray.GetSize(); j++)
			{
				// if the two nodes in the array are equal, delete 
				// the duplicate
				if (m_nodeArray[i] == m_nodeArray[j])
				{
					m_nodeArray.RemoveAt(j);
					number--;
					break;
				}
			}
		}
	}
}

// CNodeArray search methods
/*	int FindTotalNodes:
 *	Finds the number of nodes in the array that are the
 *	same as the passed in node.
 */
int CNodeArray::FindTotalNodes(CNode aNode)
{
	int result = 0;

	for(int i=0; i < m_nodeArray.GetSize(); i++)
	{
		if (m_nodeArray[i] == aNode)
			result++;
	}
	return result;
}

/*	CNode* FindClosestNeighbours
 *	Find the two closest neighbours to a node
 */
CNode* CNodeArray::FindClosestNeighbours() 
{
	int arraySize;
	int i, j;
	float d, min;
    CNode s, t;
	CNode* returnNodes;
	CArray<CNode, CNode> nearestNodes;

	min = 32768.0f;
	returnNodes = new CNode[2];

	arraySize = m_nodeArray.GetSize();

    for (i = 0; i < arraySize-1; i++)
		for (j = i+1; j < arraySize; j++)
		{
			d = m_nodeArray[i].DistanceSq(m_nodeArray[j]);
			if (d < min)
			{
				s = m_nodeArray[i];
				t = m_nodeArray[j];
				min = d;
			}
		}

	returnNodes[0] = s;
	returnNodes[1] = t;
	return returnNodes;
}

/*	CPoint FindClosestNeighbour
 *	Finds the closest neighbour in the array of nodes to a point
 */
CPoint CNodeArray::FindClosestNeighbour(CPoint aPoint) 
{
	int arraySize;
	int i;
	float d, min;
	CNode aNode;
	CPoint returnNode;

	aNode.SetNodePoint(aPoint);

	min = 32768.0f;

	arraySize = m_nodeArray.GetSize();

    for (i = 0; i < arraySize; i++)
	{	
		// Go through the array and find the minimum
		// distance between points in the array and the
		// passed in node point
		d = m_nodeArray[i].Distance(aNode);
		if (d < min)
		{
			returnNode = m_nodeArray[i].GetNodePoint();
			min = d;
		}
	}

	return returnNode;
}


// CNodeArray draw methods
BOOL CNodeArray::DrawNodes( CDC* pDC, BYTE r, BYTE g, BYTE b)
{
	CPen penArrayNode;
	if( !penArrayNode.CreatePen(PS_SOLID, 2, RGB(r,g,b)))
		return FALSE;
	CPen* pOldPen = pDC->SelectObject( &penArrayNode );

	for (int i=0;i<m_nodeArray.GetSize();i++)
	{
		m_nodeArray[i].DrawNode( pDC, 0, 0, 0 );
	}

	pDC->SelectObject( pOldPen );
	return TRUE;
	
}

IMPLEMENT_SERIAL(CNodeArray, CObject, 1)
void CNodeArray::Serialize( CArchive& ar )
{
	if(ar.IsStoring())
	{
		ar << (WORD)m_arrayID;
		m_nodeArray.Serialize(ar);
	}
	else 
	{
		WORD x;
		ar >> x;
		m_arrayID = x;
		m_nodeArray.Serialize(ar);
	}
	return;
}




/////////////////////////////////////////////////////////////////////////////
// CLink

// CLink constructors and destructors
CLink::CLink():CNodeArray()
{
	m_weight = 0.0f;
}

CLink::~CLink()
{
	m_nodeArray.RemoveAll();
}

/*	Constructor with two nodes passed in:
 *	This method adds the two nodes to the CLink array
 *	and sets the weight of the link based on the 
 *	distance between the two points
 */
CLink::CLink(CNode aNode,CNode bNode)
{
	m_weight = aNode.Distance(bNode);
}

/*	Constructor with one node passed in:
 *	This method adds the node to the CLink array.
 */
CLink::CLink(CNode aNode):CNodeArray(aNode)
{
}

CLink::CLink(const CLink &other):CNodeArray(other)
{		
	m_weight = other.m_weight;
}

// CLink methods

/*	void Add
 *	This method adds a node to the CLink array.  It 
 *  checks to see if the array already has two nodes
 *	in it's node array.  If not it adds a node, otherwise
 *	it discards the node to be added.  The add method
 *	also defines the weight of the link based on the 
 *	distance between the two points.  This method makes
 *	use of the inherited Add from CNodeArray, CLink's parent.
 */
void CLink::Add(CNode aNode)
{
	if(m_nodeArray.GetSize() < 2)
	{
		m_nodeArray.Add(aNode);
		m_arrayID = 0;
		if (m_nodeArray.GetSize() == 2);
			m_weight = m_nodeArray[0].Distance(aNode);
	}
}

// CLink operators
void CLink::operator=(const CLink &other)
{
	m_arrayID = other.m_arrayID;
	m_nodeArray.Copy(other.m_nodeArray);
	m_weight = other.m_weight;
}


// CLink drawing methods

/*	BOOL DrawLink
 *	This method draws the link.  A link, or edge in
 *	this project is defined has linking two nodes together
 *	using a straight line between the two nodes.
 */
BOOL CLink::DrawLink( CDC* pDC, BYTE r, BYTE g, BYTE b)
{
	// Define the pens required to draw the link
	CPen penLink;

	if( !penLink.CreatePen(PS_SOLID, 1, RGB(r,g,b)))
		return FALSE;

	CPen* pOldPen = pDC->SelectObject( &penLink );

	// Draw the end nodes
	CNodeArray::DrawNodes( pDC, 0, 0, 0 );

	// Get the points from the end nodes and draw a line 
	CPoint pointOne = m_nodeArray[0].GetNodePoint();
	CPoint pointTwo = m_nodeArray[1].GetNodePoint();

	pDC->MoveTo( pointOne );
	pDC->LineTo( pointTwo );

	pDC->SelectObject( pOldPen );
	return TRUE;
}


IMPLEMENT_SERIAL(CLink, CNodeArray, 1)
void CLink::Serialize( CArchive& ar )
{
	if(ar.IsStoring())
	{
		CNodeArray::Serialize(ar);
	}
	else 
	{
		CNodeArray::Serialize(ar);
		m_weight = m_nodeArray[0].Distance(m_nodeArray[1]);
	}
}

/////////////////////////////////////////////////////////////////////////////
// CConstrainedLink

// CConstrainedLink constructors and destructors

CConstrainedLink::CConstrainedLink():CLink()
{
}

CConstrainedLink::~CConstrainedLink()
{
	m_nodeArray.RemoveAll();
}

CConstrainedLink::CConstrainedLink(CNode aNode,CNode bNode):CLink(aNode,bNode)
{
}

CConstrainedLink::CConstrainedLink(CNode aNode):CLink(aNode)
{
}

CConstrainedLink::CConstrainedLink(const CConstrainedLink &other):CLink(other)
{		
}


// CConstrainedLink methods
/*	void Add
 *	This method adds a node to the CConstrainedLink array.  It 
 *  checks to see if the array already has two nodes
 *	in it's node array.  If not it adds a node, otherwise
 *	it discards the node to be added.
 *
 *	This method also sets the bounding rectangle for the 
 *	constrained link.
 *
 *	This method makes use of Add from CLink, CConstrainedLink's 
 *	parent.
 */
void CConstrainedLink::Add(CNode aNode)
{
	if(m_nodeArray.GetSize() < 2)
	{
		m_nodeArray.Add(aNode);
		m_arrayID = 0;
	}
	
	if(m_nodeArray.GetSize() == 2)
	{
		m_weight = m_nodeArray[0].Distance(aNode);
	}
}

// CConstrainedLink operator methods
void CConstrainedLink::operator=(const CLink &other)
{
	m_arrayID = other.m_arrayID;
	m_nodeArray.Copy(other.m_nodeArray);
	m_weight = other.m_weight;
}


IMPLEMENT_SERIAL(CConstrainedLink, CLink, 1)
void CConstrainedLink::Serialize( CArchive& ar)
{
	if(ar.IsStoring())
	{	
		CLink::Serialize(ar);
	}
	else 
	{
		CLink::Serialize(ar);
	}
}



/////////////////////////////////////////////////////////////////////////////
// CCircle

// CCircle constructors and destructors
CCircle::CCircle()
{
	m_rad = 0.0;
}

CCircle::CCircle(CNode aNode, double r)
{
	m_centerNode = aNode;
	m_rad = r;
}

// CCircle get and set methods
CNode CCircle::Center()
{
	return m_centerNode;
}

double CCircle::Radius()
{
	return m_rad;
}

void CCircle::Set(CNode aNode, double r)
{
	m_centerNode = aNode;
	m_rad = r;
}

// CCircle methods

/*	void CircumCircle
 *	This method defines a circle based on three nodes.
 *	It is used in the Delaunay Triangulation
 */

void CCircle::CircumCircle(CNode aNode, CNode bNode, CNode cNode)
{
	int cp;
	CVector vector;
	
	cp = vector.CrossProduct(aNode, bNode, cNode);

	CPoint p1, p2, p3, temp;
	p1 = aNode.GetNodePoint();
	p2 = bNode.GetNodePoint();
	p3 = cNode.GetNodePoint();

	if (cp != 0.0)
	{
		int p1Sq, p2Sq, p3Sq;
		int num;
		int cx, cy;

		p1Sq = p1.x * p1.x + p1.y * p1.y;
		p2Sq = p2.x * p2.x + p2.y * p2.y;
		p3Sq = p3.x * p3.x + p3.y * p3.y;
		num = p1Sq*(p2.y - p3.y) + p2Sq*(p3.y - p1.y) + p3Sq*(p1.y - p2.y);
		cx = num / (2 * cp);
		num = p1Sq*(p3.x - p2.x) + p2Sq*(p1.x - p3.x) + p3Sq*(p2.x - p1.x);
		cy = num / (2 * cp);

		temp.x = cx;
		temp.y = cy;

		m_centerNode.SetNodePoint(temp);
	}

	m_rad = m_centerNode.Distance(aNode);
}


/*	BOOL Inside
 *	This method calculates if a point is within the defined circle
 *	It returns a boolean value of TRUE if the node is in the defined
 *	circle, and FALSE otherwise.
 */
BOOL CCircle::Inside(CNode aNode)
{
	if (m_centerNode.DistanceSq(aNode) < (m_rad*m_rad))
		return TRUE;
	else
		return FALSE;
}



