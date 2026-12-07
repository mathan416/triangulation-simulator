
/////////////////////////////////////////////////////////////////////////////
// class CNode

class CNode : public CObject
{
public:
	CNode();
	CNode( UINT nPenWidth );
	CNode( CPoint nodePoint );
	CNode( UINT nPenWidth, CPoint nodePoint );
	CNode( const CNode &other );
	void operator=(const CNode &other);

protected:
	DECLARE_SERIAL(CNode)

// attributes
protected:
	UINT m_nPenWidth;

public:
	CPoint m_nodePoint;
	int m_nId;

// operations
public:
	BOOL DrawNodes( CDC* pDC );

public:
	virtual void Serialize( CArchive& ar );
};


/////////////////////////////////////////////////////////////////////////////
// class CArrayOfNodes
class CArrayOfNodes : public CObject
{
public:
	CArrayOfNodes(CNode aNode);
	void add(CNode aNode);
	int replace(CNode aNode, int aNodeId);
	int replace(CNode aNode, CNode bNode);
	int remove(CNode aNode);
	int remove(int aNodeId);
	

protected:
	CArrayOfNodes();
	DECLARE_SERIAL(CArrayOfNodes)

// attributes
// protected:

public:
	int m_aonId;
	CArray<CNode, CNode> m_nodeArray;


// operations
public:
	BOOL DrawArrayOfNodes( CDC* pDC );

public:
	virtual void Serialize( CArchive& ar );
};


/////////////////////////////////////////////////////////////////////////////
// class CTriangle

class CTriangle : public CArrayOfNodes
{
public:
	CTriangle(CNode aNode, CNode bNode, CNode cNode);
	CTriangle(CNode aNode, CNode bNode);
	CTriangle(CNode aNode);
	void add(CNode aNode);
	virtual void Serialize( CArchive& ar );

protected:
	CTriangle();
	DECLARE_SERIAL(CTriangle)	
};


/////////////////////////////////////////////////////////////////////////////
// class CLink
class CLink : public CArrayOfNodes
{
public:
	CLink(CNode aNode,CNode bNode);
	Clink(CNode aNode);
	void add(CNode aNode);
	virtual void Serialize( CArchive& ar );

protected:
	CLink();
	DECLARE_SERIAL(CLink)
};

