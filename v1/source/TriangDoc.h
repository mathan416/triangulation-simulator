/////////////////////////////////////////////////////////////////////////////
//	Triangulation Simulator 1.0
/////////////////////////////////////////////////////////////////////////////
//	Written by Iain J.R. Bennet
//	Honours Project - 95.495
//	Prosenjit K. Bose - Academic Advisor
//	Copyright 1998
/////////////////////////////////////////////////////////////////////////////
// TriangDoc.h : interface of the CTriangDoc class
//
/////////////////////////////////////////////////////////////////////////////
// class CNode
// A node is an object which contains a CPoint object and a node ID.
// This class is used for verticies in this project

class CNode : public CObject
{
public:
	// Constructors and destructors
	CNode();
	~CNode();
	CNode( CPoint nodePoint );
	CNode( CPoint nodePoint, int nId );
	CNode( const CNode &other );

	// Operators
	void operator=(const CNode &other);
	BOOL operator==(const CNode &other);

	// Set and Get methods
	void SetNodeId(int nId);
	int GetNodeId();
	void SetNodePoint(CPoint nPoint);
	CPoint GetNodePoint();

	// Drawing methods
	BOOL DrawNode( CDC* pDC, BYTE r, BYTE g, BYTE b);

	// Geometry methods
	float Distance(CNode aNode);
	float DistanceSq(CNode aNode);


protected:
	DECLARE_SERIAL(CNode)
	// Protected member variables
	CPoint m_nodePoint;								// node's point
	int m_nodeID;										// ID of node
	virtual void Serialize( CArchive& ar );
};





/////////////////////////////////////////////////////////////////////////////
// class CVector
// A vector is used by CCircle object

class CVector : public CObject
{
public:
	// Constructor and Destructors
	CVector();
	CVector(CNode aNode, CNode bNode);
	CVector(int u, int v);

	// Set and Get methods
	void SetRealPoints(CNode aNode, CNode bNode);

	// CVector methods
	int DotProduct(CVector v);
	int DotProduct(CNode aNode, CNode bNode, CNode cNode);

	int CrossProduct(CVector v);
	int CrossProduct(CNode aNode, CNode bNode, CNode cNode);

	// Public member variables
	int u,v;
};


/////////////////////////////////////////////////////////////////////////////
// class CNodeArray
// A CNodeArray is an object which contains an arry of CNode objects and an
// array ID.

class CNodeArray : public CObject
{
public:
	// Constructors and Destructors
	CNodeArray();
	~CNodeArray();
	CNodeArray(CNode aNode);
	CNodeArray(const CNodeArray &other);
	
	// Get and Set methods
	int GetArrayId();
	void SetArrayId(int id);
	CNode GetAt(int position);
	void SetAt(int id, CNode aNode);
	const int GetArraySize();
	int GetSubscript(CNode aNode);

	// Operator methods
	void operator=(const CNodeArray &other);
	CNode &operator[]( int index );
	
	// Array methods
	BOOL IsEmpty();
	void Empty();
	virtual void Add(CNode aNode);
	void RemoveAt(int pos);
	void CleanUpNodes();

	// Array search methods
	int FindTotalNodes(CNode aNode);
	CNode* FindClosestNeighbours();
	CPoint FindClosestNeighbour(CPoint aNode); 
	
	// Draw methods
	BOOL DrawNodes( CDC* pDC, BYTE r, BYTE g, BYTE b);

	virtual void Serialize( CArchive& ar );

protected:
	DECLARE_SERIAL(CNodeArray)
	// Protected member variables
	int m_arrayID;									// array ID
	CArray<CNode, CNode> m_nodeArray;				// array of nodes
};


/////////////////////////////////////////////////////////////////////////////
// class CLink
// A CLink is built from CNodeArray and is an array of size two.  
// This object creates the edges in the project

class CLink : public CNodeArray
{
public:
	// Constructors and Destructors
	CLink();
	~CLink();
	CLink(CNode aNode,CNode bNode);
	CLink(CNode aNode);
	CLink(const CLink &other);

	// CLink methods
	void Add(CNode aNode);

	// Operators methods
	void operator=(const CLink &other);

	// Drawing methods
	BOOL DrawLink( CDC* pDC, BYTE r, BYTE g, BYTE b );

	void Serialize( CArchive& ar );

	// Public member variables
	float m_weight;									// weight of link

protected:
	DECLARE_SERIAL(CLink)
};


/////////////////////////////////////////////////////////////////////////////
// class CConstrainedLink
// A CConstrainedLink is a special type of CLink with a bounding rectangle.  
// This object creates the constrained edges in the project

class CConstrainedLink : public CLink
{
public:
	// Constructors and Destructors
	CConstrainedLink();
	~CConstrainedLink();
	CConstrainedLink(CNode aNode,CNode bNode);
	CConstrainedLink(CNode aNode);
	CConstrainedLink(const CConstrainedLink &other);

	// CConstrainedLink methods
	void Add(CNode aNode);

	// Operator methods
	void operator=(const CLink &other);

	void Serialize( CArchive& ar );

protected:
	DECLARE_SERIAL(CConstrainedLink)
	// protected member variables
};


/////////////////////////////////////////////////////////////////////////////
// class CCircle
// A CCircle is an object which contains a radius and a center node.
// This object is used in the Delaunay Triangulation

class CCircle : public CObject
{
public:
	// Constructors and Destructors
	CCircle();
	CCircle(CNode aNode, double r);
	
	// Get and Set methods
	CNode Center();
	double Radius();
	void Set(CNode aNode, double r);

	// Circle methods
	void CircumCircle(CNode aNode, CNode bNode, CNode cNode);
	BOOL Inside(CNode aNode);

	// Public member variables
	CNode m_centerNode;								// center of circle
	double m_rad;										// radius of circle
};


////////////////////////////////////////////


class CTriangDoc : public CDocument
{
public:
	// Triangulation methods
	void Triangulate();
	
	// Delaunay Triangulation methods
	void DelaunayTriangulation(CNodeArray points);
	void DelaunayTriangulationConstrained();

	// Greedy Triangulation
	void GreedyTriangulation(CNodeArray points);
	void GreedyTriangulationConstrained();
	void Quicksort(int first, int last);
	int Partition(int first, int last);

	// Triangulation by Otectomy methods
	void OtectomyTriangulation(CNodeArray P);
	void OtectomyTriangulationRecursive(int n, CNodeArray P);
	void OtectomyTriangulationConstrained(CNodeArray P);

	// Visibility Graph methods
	void VisibilityGraph(CNodeArray points);
	void CompleteGraph(CNodeArray points);
	void SpanningRatio();

	// Shortest path methods
	void FindShortestPaths();
	void Path(int start, int end);
	void Path(CNode start, CNode end);
	void Path(CPoint startPoint, CPoint endPoint);
	void ShowDistance();

	// Support methods for Triangulation by Otectomy
	int AreaPoly2();
	int Area2(CNode aNode, CNode bNode, CNode cNode);
	BOOL Between( CNode aNode, CNode bNode, CNode cNode);
	void ClipEar( int i, int n, CNodeArray* P);
	BOOL Collinear(CNode aNode, CNode bNode, CNode cNode);
	BOOL Diagonal(int i, int j, CNodeArray* P);
	BOOL Diagonalie( int i, int j, CNodeArray *P);
	BOOL InCone( int i, int j, CNodeArray* P);
	BOOL Intersect( CNode aNode, CNode bNode, CNode cNode, CNode dNode);
	BOOL IntersectProp (CNode aNode, CNode bNode, CNode cNode, CNode dNode);
	BOOL Left(CNode aNode, CNode bNode, CNode cNode);
	BOOL LeftOn(CNode aNode, CNode bNode, CNode cNode);
	BOOL Xor( BOOL x, BOOL y);

	// CTriangDoc methods
	void CleanUpEdges();
	BOOL ConstrainedExistsInEdges(CConstrainedLink* aLink);
	int FindEdgeLinks(CNode aNode, CNode bNode);
	int FindConstrainedEdgeLinks(CNode aNode, CNode bNode);
	CPen* GetCurrentPen() { return &m_penCur; };
	CSize GetDocSize() { return m_sizeDoc; }
	void DeletePathArrays();

	// Member variable methods
	CNode* NewNode();
	CNodeArray* NewArrayOfNodes();
	CLink* NewEdge();
	CConstrainedLink* NewConstrainedEdge();
	void DeleteEdgeLinks(CLink aLink);

	// Public member variables
	BOOL m_triPathMode;										// triangulate or shortest path mode

	CNode m_CTDNode;										// arbitrary node
	CNode m_CTDStartNode;									// start of path node
	CNode m_CTDEndNode;										// end of path node
	
	CNodeArray m_CTDNodes;									// array of nodes
	CNodeArray m_CTDPath;									// array of nodes in the shortest path

	CArray<CLink, CLink> m_CTDEdges;						// array of edges
	CTypedPtrList<CObList, CConstrainedLink*>m_CTDConstrainedEdges;
															// linked list of constrained edges
	BOOL m_arraysAllocated;

	
protected:
	// Protected member variables
	CSize m_sizeDoc;										// size of document
	int m_algorithm;										// algorithm to use
	UINT m_nPenWidth;										// pen width
	CPen m_penCur;											// current pen

	int m_arraySize;
	int **m_CTDPathArray;									// path matrix
	float **m_CTDShortCostArray;							// cost matrix
	float **m_CTDCostArray;									// cost matrix

	// Protected methods
	void InitDocument();
	CTriangDoc();
	//DECLARE_DYNCREATE(CTriangDoc)
	DECLARE_SERIAL(CTriangDoc)

// Operations
public:
	
// Overrides
	// ClassWizard generated virtual function overrides
	//{{AFX_VIRTUAL(CTriangDoc)
	public:
	virtual BOOL OnNewDocument();
	virtual void Serialize(CArchive& ar);
	virtual void DeleteContents();
	virtual BOOL OnOpenDocument(LPCTSTR lpszPathName);
	//}}AFX_VIRTUAL

// Implementation
public:
	virtual ~CTriangDoc();
#ifdef _DEBUG
	virtual void AssertValid() const;
	virtual void Dump(CDumpContext& dc) const;
#endif

protected:

// Generated message map functions
protected:
	//{{AFX_MSG(CTriangDoc)
	afx_msg void OnEditClearAll();
	afx_msg void OnToolsTriangulatepoints();
	afx_msg void OnUpdateEditClearAll(CCmdUI* pCmdUI);
	afx_msg void OnUpdateToolsTriangulatepoints(CCmdUI* pCmdUI);
	afx_msg void OnUpdateToolsShortestPath(CCmdUI* pCmdUI);
	afx_msg void OnUpdateToolsTriangulate(CCmdUI* pCmdUI);
	afx_msg void OnToolsShortestPath();
	afx_msg void OnToolsTriangulate();
	afx_msg void OnToolsSpanningratio();
	afx_msg void OnUpdateToolsSpanningratio(CCmdUI* pCmdUI);
	//}}AFX_MSG
	DECLARE_MESSAGE_MAP()
};

/////////////////////////////////////////////////////////////////////////////


