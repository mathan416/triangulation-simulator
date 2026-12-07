# Triangulation Simulator 1.0: Programmer’s Documentation

Carleton University School of Computer Science. Prepared as a requirement for 95.495.
Iain Bennett, 13 April 1998. Academic advisor: Prosenjit K. Bose.

*Converted in 2026 from the original Word 95 file on the project diskette (the programmer’s guide). Text and
tables are as written; contact details and the contents page are omitted, superscripts in
complexities are restored, and a few table cells that were empty or merged in the original are
left as they were.*

## 1. Introduction

A triangulation is the set of triangles created by drawing three edges between three nodes.  A "good" triangulation is one where a triangular grid is as equilateral as possible in order to avoid long and thin triangles. [1]

Triangulation Simulator is an application which, when given a set of nodes finds: the Delaunay Triangulation; the Greedy Triangulation; the Triangulation by Otectomy; and the Visibility Graph.  Constrained versions of the algorithm may be run when a set of edge constraints are given which must be present in the final triangulation.

This document describes various programming issues.

## 2. System Requirements

Triangulation Simulator was written under the Windows 95 Operating System using Microsoft Visual C++ 4.0.  A PC class computer with an Intel 486 or Pentium processor, with 8 megabytes of memory, and 1 megabyte of hard drive space is required, running Microsoft Windows 95, Microsoft Windows 98 or Microsoft Windows NT 4.0 operating system.

## 3. Objects

### 3.1 CNode

The CNode object represents vertices in the Triangulation Simulator document.  A CPoint object could have easily been used.  CNodes are used to add future functionality, easily.  CNode objects have two member variables and fourteen methods:

| Variable name | Type | Description |
|---|---|---|
| m_nodeID | int | ID of node |
| m_nodePoint | CPoint | Point in document |

| Method name | Description |
|---|---|
| CNode() | Constructor |
| CNode( CPoint ) | Constructor which assigns the passed in CPoint to m_nodePoint |
| CNode( CPoint, int); | Constructor which assigns the passed in CPoint and int to m_nodePoint and m_nodeID respectively |
| CNode( const CNode &); | Copy constructor |
| void operator=(const CNode &) | Assignment operator |
| BOOL operator==(const CNode &) | Equivalence operator |
| int GetNodeId(); | Get method for the node’s ID value |
| CPoint GetNodePoint(); | Get method for the node’s point |
| BOOL DrawNode( CDC*, BYTE, BYTE, BYTE); | Draw method for points |
| float Distance(CNode); | Gets the distance between the current CNode object and another CNode |
| float DistanceSq(CNode); | Gets the distance squared between the current CNode object and another CNode |
| virtual void Serialize( CArchive& ); | Serialization method for loading and saving CNode objects |

### 3.2 CNodeArray

The CNodeArray object represent arrays of nodes in the Triangulation Simulator document.  This array object has two member variables, and twenty-two methods:

| Variable name | Type | Description |
|---|---|---|
| m_arrayID | int | ID of array of nodes |
| m_nodeArray | Array of nodes |  |

| Method name | Description |
|---|---|
| CNodeArray(); | Constructor |
| CNodeArray(CNode); | Constructor that adds a CNode object to it’s array |
| CNodeArray(const CNodeArray &); | Copy constructor |
| int GetArrayId(); | Get method for the array’s ID |
| void SetArrayId(int); | Set method for the array’s ID |
| CNode GetAt(int); | Get method for a specific CNode in the array |
| void SetAt(int id, CNode); | Set method for setting a CNode at a specific position in the array |
| int GetSubscript(CNode); | Get subscript for getting the subscript of the passed in node in the array |
| void operator=(const CNodeArray &); | Assignment operator |
| CNode &operator[]( int); | Subscript operator |
| BOOL IsEmpty(); | Returns TRUE if the array is empty and FALSE if not |
| void Empty(); | Empties the array |
| virtual void Add(CNode); | Adds a CNode object to the array |
| void RemoveAt(int); | Removes a CNode from the array |
| void CleanUpNodes(); |  |
| int FindTotalNodes(CNode); | Finds the number of nodes in the array that are equivalent to the passed in CNode |
| BOOL DrawNodes( CDC*, BYTE, BYTE, BYTE ); | Draws each node in the array |
| virtual void Serialize( CArchive& ); | Serialization method for loading and saving CNodeArray objects |

### 3.3 CLink

The Clink object is a child of CNodeArray and defines edges within the document.  A CLink object has the following member variables, and nine methods:

| Variable name | Type | Description | Inherited from |
|---|---|---|---|
| m_arrayID | int | ID of array of nodes | CNodeArray |
| m_nodeArray | CArray of CNodes | Array of nodes | CNodeArray |
| m_weight | float | Weight of the link |  |
|  | Method name | Description |  |
| CLink() | Constructor - inherits from CNodeArray |  |  |
| ~CLink() | Destructor |  |  |
| CLink(CNode,CNode) | Constructor which adds two end points to the CLink object - inherits from CNodeArray |  |  |
| CLink(CNode) | Constructor which adds one end point to the CLink object - inherits from CNodeArray |  |  |
| CLink(const CLink &) | Copy constructor - inherits from CNodeArray |  |  |
| void Add(CNode) | Adds a node to the CLink object - overrides CNodeArray add method | void operator=(const CLink &) | Assignment operator - overrides CNodeArray assignment operator |
| BOOL DrawLink( CDC*, BYTE, BYTE, BYTE) | Draw method - overrides CNodeArray |  |  |
| void Serialize( CArchive& ) | Serialize method - inherits from CNodeArray |  |  |
| Other methods from CNodeArray are automatically inherited |  |  |  |

### 3.4 CConstrainedLink

The CConstrainedLink object is exactly the same as and is the child of the CLink object.  CConstrainedLinks are used to represent constrained edges in the Triangulation Simulator document and should be used for future functionality.  An instance of CConstrainedLink inherits three member variables, and seven methods:

| Variable name | Type | Description | Inherited from |
|---|---|---|---|
| m_arrayID | int | ID of array of nodes | CNodeArray |
| m_weight | float | Weight of the link | CLink |

| Method name | Description |
|---|---|
| CConstrainedLink() | Constructor - inherits from CLink |
| CConstrainedLink(CNode ) | Constructor which adds one end point to the CConstrainedLink object - inherits from CLink |
| CConstrainedLink(const CConstrainedLink &); | Copy constructor - inherits from CLink |
| void Add(CNode) | Adds a node to the CConstrainedLink object - overrides CLink add method |
| void operator=(const Clink &) | Assignment operator - overrides CLink assignment operator |
| void Serialize( CArchive& ) | Serialize method - inherits from CLink |
| Other methods from CLink are automatically inherited |  |

### 3.5 CCircle

The CCIrcle object represents circles used in the Delaunay triangulation. CCircle has two member variables, and seven methods:

| Variable name | Type | Description | m_rad | double | Radius of the circle |
|---|---|---|---|---|---|
| m_centerNode | CNode | Center of the circle |  |  |  |

| Method name | Description |
|---|---|
| CCircle(); | Constructor CCircle(CNode aNode, double r); |
| CNode Center(); | Get method for returning the center node |
| double Radius(); | Get method for returning the radius |
| void Set(CNode aNode, double r); | Set method for setting the center node and radius |
| void CircumCircle(CNode aNode, CNode bNode, CNode cNode); | Sets the center node and radius by calculating the circle defined by three CNodes |
| BOOL Inside(CNode aNode); | Returns TRUE if the passed in node is inside the circle and FALSE if not |

### 3.6 CVector

The CVector object represents vectors used in with the CCircle object. They have two member variables, and eight methods:

| Variable name | Type | Description | u | int | Change in x co-ordinate | v | int | Change in y co-ordinate |
|---|---|---|---|---|---|---|---|---|

| Method name | Description |
|---|---|
| CVector(); | Constructor CVector(CNode, CNode); |
| CVector(int, int); | Constructor taking the change in x and y co-ordinates for describing a vector |
| void SetRealPoints(CNode, CNode); | Set method for creating the vector from two CNodes |
| int DotProduct(CVector); | Returns the dot product of two vectors |
| int DotProduct(CNode, CNode, CNode); | Returns the dot product of three nodes |
| int CrossProduct(CVector); | Returns the cross product of two vectors |
| int CrossProduct(CNode, CNode, CNode); | Returns the cross product of three nodes |

### 3.7 CAboutDlg

The CAboutDlg handles the About dialogue box.  It has no member variables.

### 3.8 CDistanceDlg

The CDistanceDlg handles the Distance dialogue box. They have two member variables:

| Variable name | Type | Description |
|---|---|---|
| m_measureSL | floating point | Represents the length of the straight line |
| m_measureUE | floating point | Represents the length of the shortest path |

### 3.9 CTriangDlg

The CTriangDlg handles the Triangulation dialogue box. Each instance of CTriangDlg has one member variable:

| Variable name | Type | Description |
|---|---|---|
| m_algorithm | int | Describes which triangulation algorithm to run |

### 3.10 CSpanningDlg

The CSpanningDlg handles the Spanning Ratio dialogue box. Each instance of CSpanningDlg has one member variable:

| Variable name | Type | Description |
|---|---|---|
| m_measureSR | float | The spanning ratio of the triangulation |

### 3.11 CTriangDoc

CTriangDoc handles each document instance.  They have fifteen member variables, and fifty-seven methods:

| Variable name | Type | Description |
|---|---|---|
| m_sizeDoc | CSize | Holds the size of the Triangulation Simulator document. |
| m_algorithm | Describes which triangulation algorithm to run |  |
| m_nPenWidth | UINT | Represents the pen width |
| m_penCur | CPen | The current pen used for drawing |
| m_arraysAllocated | BOOL | Flag for telling the Triangulator Simulator document that the shortest path arrays have been allocated |
| m_arraySize | int | The size of the shortest path arrays when allocated |
| m_CTDPathArray |  |  |
| m_CTDShortCostArray | An x by x array representing the cost of traveling between nodes using the shortest path |  |
| An x by x array representing the cost of traveling between nodes |  |  |
| m_triPathMode | BOOL | Flag for telling the Triangulation Simulator which mode it is in |
| m_CTDStartNode | CNode | Starting node for shortest path |
| m_CTDEndNode; | CNode | End node for shortest path |
| m_CTDNodes |  |  |
| m_CTDPath | Array of nodes in the shortest path |  |
| m_CTDEdges | CArray of CLinks | Array of edges in the document |
| m_CTDConstrainedEdges | Pointer list of constrained edges in the document |  |

| Method name | Description |
|---|---|
| void Triangulate() | When m_algorithm is set, every time a user triangulates a set of nodes, this method selects the appropriate algorithm to run |
| Delaunay triangulation algorithm passing in an array of nodes |  |
| void DelaunayTriangulationConstrained() |  |
| void GreedyTriangulation(CNodeArray) | Greedy triangulation algorithm passing in an array of nodes |
| void OtectomyTriangulationRecursive(int, CNodeArray) | Recursive Triangulation by Otectomy algorithm |
| void OtectomyTriangulationConstrained(CNodeArray) | Constrained Triangulation by Otectomy |
| void VisibilityGraph(CNodeArray) | Visibility graph algorithm |
| void CompleteGraph(CNodeArray) |  |
| void SpanningRatio(); | Calculates the spanning ratio of the graph |
| void Path(CNode, CNode) | Wrapper code for finding the shortest path between two nodes |
| void Path(CPoint, CPoint) | Wrapper code for finding the shortest path between two points |
| void ShowDistance() | Displays the distance dialogue box with the distance between two nodes |
| int Area2(CNode, CNode, CNode) | Returns the area of the area defined by three nodes |
| BOOL Between( CNode, CNode, CNode) | Returns true of all of the nodes are collinear and the last node passed in falls on the closed segment |
| void ClipEar( int, int, CNodeArray*) | Removes a node from the node array starting at the first passed in subscript and shifts all nodes in the array |
| BOOL Collinear(CNode, CNode, CNode) | Returns TRUE if the last node passed in is collinear or on a line defined by two the first two node objects passed in |
| BOOL Diagonal(int, int, CNodeArray* ) | Returns true if the edge defined by the passed in nodes is a proper internal diagonal of the polygon defined by the node array |
| BOOL Diagonalie( int, int, CNodeArray *) | Returns true if the nodes at the passed in subscripts form a proper internal or external diagonal of the passed in node array |
| BOOL Intersect( CNode, CNode, CNode, CNode) | Returns TRUE if two line segments defined by two nodes passed in intersect properly or improperly |
| BOOL IntersectProp (CNode, CNode, CNode, CNode) | Returns TRUE if and only if two line segments share a point interior to both line segments |
| BOOL LeftOn(CNode, CNode, CNode) | Returns TRUE if the last node passed in is left of or on an edge defined by two nodes |
| BOOL Xor( BOOL, BOOL) | Exclusive or method |
| void CleanUpEdges() | Iterates through the array of edges and deletes duplicate edges |
| BOOL ConstrainedExistsInEdges(CConstrainedLink*) | Returns TRUE if a constrained edge exists in the array of edges otherwise FALSE |
| int FindEdgeLinks(CNode, CNode ) | Returns the number of edges with the passed in end nodes |
| int FindConstrainedEdgeLinks(CNode, CNode) | Returns the number of constrained edges with the passed in end nodes |
| CSize GetDocSize() | Get method for getting the document size |
| void DeletePathArrays() | Destructor method for deleting the arrays related to the shortest path |
| CNode* NewNode() | Get method for getting a pointer to a new node |
| CNodeArray* NewArrayOfNodes() | Get method for getting a pointer to a new array of nodes |
| CLink* NewEdge() | Get method for getting a pointer to a new edge |
| CConstrainedLink* NewConstrainedEdge() | Get method for getting a pointer to a new constrained edge |
| void DeleteEdgeLinks(CLink) | Delete an edge link that is equal to the passed in edge |
| virtual BOOL OnNewDocument() |  |
| virtual void Serialize(CArchive& ) | Serialize method - inherits from CLink |
| afx_msg void OnEditClearAll() | Handler for the clear all option in the edit menu |
| afx_msg void OnToolsTriangulatepoints(); | Handler for the triangulating points |
| afx_msg void OnUpdateEditClearAll(CCmdUI* ) | Update handler for the clear all option |
| afx_msg void OnUpdateToolsTriangulatepoints(CCmdUI* ); |  |
| afx_msg void OnUpdateToolsShortestPath(CCmdUI*) | Update handler for the selecting shortest path option |
| afx_msg void OnToolsShortestPath() | Handler for finding the shortest path |
| afx_msg void OnToolsTriangulate() | Handler for changing the mode between point and shortest path mode |
| virtual ~CTriangDoc() | Destructor |

The ‘OnUpdate’ methods update the graphical user interface.  For example, if no nodes exist in the document, you cannot triangulate points.  That option is not available.  As soon as nodes exist, the option becomes available.  The ‘On’ methods update items within the document, such as setting the ‘m_triPathMode’ member variable to TRUE or FALSE.

### 3.12 CTriangView

CTriangView handles each document view.  It has fifteen member variables and nineteen methods:

| Variable name | Type | Description |
|---|---|---|
| m_pNodeCur | CNode* | Pointer to current node |
| m_pNodePrev | CNode* | Pointer to previous node |
| m_pCEdge | Constrained edge |  |
| m_ptPrev | CPoint; | Previous point |

| Method name | Description |
|---|---|
| CTriangView() | Constructor |
| afx_msg void OnLButtonDown(UINT, CPoint) | Handler when the left mouse button is pressed |
| afx_msg void OnLButtonUp(UINT, CPoint) | Handler when the left mouse button is released |
| afx_msg void OnRButtonDown(UINT, CPoint) | Handler when the right mouse button is pressed |
| afx_msg void OnRButtonUp(UINT, CPoint) | Handler when the right mouse button is released |
| afx_msg void OnMouseMove(UINT, CPoint) | Handler when the mouse is moved over the document |
| virtual void OnDraw(CDC*); | Handler when the document needs to be redrawn |
| virtual void OnUpdate(CView* , LPARAM , CObject* ) | Handler for when the document’s data changes |
| virtual BOOL OnPreparePrinting(CPrintInfo*) | Handler for preparing printing to a printer |
| virtual void OnBeginPrinting(CDC*, CPrintInfo*) | Handler for beginning printing |
| virtual void OnPrint(CDC*, CPrintInfo* ) | Handler for printing to a printer |
| PrintPageHeader(CDC*, CPrintInfo*, CString&) | Prints a standard header on all pages in the document |
| CTriangDoc* GetDocument() | Returns the current instance of the document |

### 3.13 CMainFrame and CChildFrame

CMainFrame and CChildFrame is generated by Microsoft Visual C++ 4.0 to handle frames in the document view.

### 3.14 CTriangApp

*(No text in the original.)*

## 4. Algorithms

### 4.1 Delaunay Triangulation

The Delaunay Triangulation algorithm presented in this paper is an O(n⁴) algorithm based on an algorithm found in a Java based application written by Geoff Leach of the Royal Melbourne Institute of Technology.

There are improvements to the running time of this algorithm. Algorithms exist that run in O(n²) and O(n³) time using helper functions. Much of the optimizations also come from the use of data structures.  [9] A divide and conquer algorithm is the fastest and a sweepline algorithm close behind. [8]  There are also flipping algorithms, and incremental construction algorithms. [10]

The O(n⁴) algorithm was chosen to make the source code easier to read for students studying algorithms.  Like the intention of Geoff Leach’s Applet, it also demonstrates to students the need for fast and efficient algorithms.

### 4.2 Greedy Triangulation

The greedy triangulation adds edges in order from the shortest to the largest provided that any added edge does not cross an edge previously added.[11]

The algorithm presented is an O(n²) algorithm which adds every possible edge to an edge list, and orders them by increasing distance.  Each edge is added to the list of edges in the triangulation provided they do not cross with another edge present in the algorithm.

There are definite improvements to this algorithm. An efficient algorithm for computing the greedy triangulation goes back at least to 1970.  Most of the improvements are  related to better data structures, faster edge crossing detection. [11]

### 4.3 Triangulation by Otectomy

The Triangulation by Otectomy algorithm presented in this paper is an O(n⁴) algorithm based on an algorithm found in “Computational Geometry in C” by Joseph O’Rourke.

The Triangulation by Otectomy algorithm finds potential diagonals, cuts the polygon in two and triangulates the pieces recursively.[3]  The algorithm itself only finds the diagonal edges and is dependent on the order the nodes are passed in.  The outer edges of the polygon must be drawn in the order added to the document.

Although a constrained version of this algorithm exists, it does not seem to make sense since any added nodes and constrained edges are part of the edge of the polygon defined.

### 4.4 Constrained Triangulation Algorithms

The constrained triangulation algorithms use a triangulation method, whether it is the Delaunay, or Greedy Triangulation methods, or Triangulation by Otectomy.  The algorithm then iterates through the arrays of constrained edges and regular edges to eliminate edges that cross.

For each edge that crosses a constrained edge, the end points are determined to be on either side of the constrained edge.  The points on both sides are triangulated with the end points of the constrained edge.  This gives a sub-triangulation in the triangulation with none of the edges crossing the constrained edge.

An efficient means of finding edges that cross could be used to make the algorithm more efficient.  The current algorithm is O(n²).

### 4.5 Sorting Algorithms

Sorting algorithms are very important, especially within the Greedy Triangulation algorithm.  The choice of algorithm can affect the running time significantly.

A  bubble sort algorithm could be used.  In order to triangulate over two-hundred points, the bubble sort algorithm would take over seven hours.  Using a quicksort algorithm, the run time of triangulating two-hundred points is significantly reduced.

Using two loops, every element in an array is compared to each other sequentially.  If an element is larger or smaller than another, then it is either left alone, or swapped with the element it is being compared to.  Using this approach, a bubble sort algorithm runs in O(n²) time. [2]

Given 200 nodes, there can be 19,900 edges. If the algorithm iterates through every edge comparing the weight of each edge and swapping edges, there are 396,010,000 possible comparisons and swaps.

The quicksort is a recursive algorithm splitting an array by using a random pivot element.  The pivot element is placed in the correct place by placing elements on the appropriate side, unsorted.  The algorithm recurses on the two arrays eventually sorting the complete array.[12]

A quicksort algorithm runs in O(n lg n) time in the average case, and O(n²) in the worst case.[2]  If the algorithm iterates through every edge comparing the weight of each edge and swapping edges, there are between 196,979 and 396,010,000  possible comparisons and swaps in the average case.[12]

### 4.6 Complete and Visibility Graphs

The complete graph algorithm iterates through connects each node to every other node so that that there is only one edge between each node.

The visibility graph is an O(n²) algorithm which connects each node to every other node in a graph provided the edge connecting two nodes does not cross a constrained edge.  If there are no constrained edges, the user is left with a complete graph.  The visibility graph is used in calculating the spanning ratio of a triangulation.

The algorithm presented finds the complete graph using the complete graph algorithm, and removes any edges which cross a constrained edge.

### 4.7 Dealing With Line Segments That Cross

The problem of dealing with line segments can be accomplished easily using linear geometry.  By solving two linear equations in the slope-intercept form and checking to see if the point falls between the line segments, it can be determined if two lines cross and the point at which the two lines cross.  This method is messy and prone to error as there are many basis cases.[3]

An easier method is to use a signed-area approach.  The method, Area2, returns a signed area of a triangle described by three nodes.  The Left, LeftOn and Collinear methods use the sign and the value returned by Area2 to determine if a point is on the left of, or on the edge described by two passed in nodes.  A positive value means the point is left of an edge.  A negative value means the point is to the right of an edge.[3]

Using these methods, code for determining if lines intersect can be developed.  A method determining proper intersection called, IntersectProp, determines if two lines intersect at a point interior to both line segments provided that no three of the four endpoints are collinear.

Improper intersection occurs when an end point of one segment, say c, lies on the other line segment, say ab.  The point has to be determined if it is between the other line segment.  If the three points are not collinear then point does not lie between the line segment bc.

The method, Intersect, determines if a line intersects another.  It verifies if the two lines intersect properly using IntersectProp.  If not then the between property of each end point is checked.

The code to determine if a line segment intersects another using this signed-area approach is much easier to read than determining intersection using the slope intercept form.

### 4.8 Shortest Path

The algorithm used to find the shortest path is Floyd and Warshall’s algorithm for the shortest path problem.  It uses three two dimensional arrays:  An array of costs of  traversing an edge which produces an array of lengths of shortest paths, and a matrix which gives the shortest path for all starting and ending nodes. [6]

The arrays are indexed by integers representing the node’s subscript in the array of nodes.

The algorithm used in Triangulation Simulator is O(n³).  The algorithm goes through and compares the length of two edges - one straight edge between nodes, and two edges compounded.  If the length of the two compounded edges is smaller than the single edge then set the length of the  longer edge to the new length of the smaller compounded edge.  Set the midpoint of the edges to k.

The user knows the start and end nodes, but does not know the nodes in between.  Given the two nodes, the user knows the subscript of each node in the node array.  The subscripts are used the shortest path matrix.  To find the shortest path between two nodes, we access the value at the start node’s subscript row, and end node’s subscript column.  The algorithm follows each subscript recursively until it hits a value of -1 where the algorithm ends.

The shortest path for a given triangulation is calculated once, the first time a user finds the shortest path from one node to another.

Floyd and Warshall’s algorithm is a much simpler approach to finding the shortest path between two nodes, but Dijkstra’s algorithm could be much faster.  The Floyd and Warshall algorithm calculates the entire path matrix and can use previously calculated information to assist in finding new shortest paths.  Since Dijkstra’s algorithm does not calculate unnecessary information such as the shortest path between all nodes, it runs much faster.[5]

### 4.9 Spanning Ratio

The spanning ratio represents how closely a regular triangulation approximate the complete graph of a given set of nodes.  For a constrained versions of this problem, this ratio shows how close the constrained triangulation approximates the visibility graph. The closer the spanning ratio of a graph  is to 1.00, the closer the graph approximates approaches the visibility graph.

The spanning ratio for triangulations is calculated by taking the length of all shortest paths for a given triangulation, dividing it by the length of the shortest path in the visibility graph.  The largest value determined is returned.  In it’s present form, the algorithm used in Triangulation Simulator is O(n²).

## 5. Portability

Most of Triangulation Simulator is portable to other systems, such as Linux, AmigaOS, BeOS, NeXT Step and Rhapsody, with the exception of all of the graphics routines, and a few minor tweaks to the data structures.  Using the Microsoft Visual C++ 4.0 Cross Development for Macintosh system, Triangulation Simulator could be compiled and run on an Apple Macintosh computer.
