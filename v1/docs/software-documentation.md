# Triangulation Simulator 1.0: Software Documentation

Carleton University School of Computer Science. Prepared as a requirement for 95.495.
Iain Bennett, 13 April 1998. Academic advisor: Prosenjit K. Bose.

*Converted in 2026 from the original Word 95 file on the project diskette (the user manual). Text and
tables are as written; contact details and the contents page are omitted, superscripts in
complexities are restored, and a few table cells that were empty or merged in the original are
left as they were.*

## 1. Introduction

A triangulation is the set of triangles created by drawing three edges between three nodes.  A "good" triangulation is one where a triangular grid is as equilateral as possible in order to avoid long and thin triangles. [1]

Triangulations are used in digital surface modeling and simulation.  Applications include geographical data processing, computer aided design,[1]  simulation of the growth of crystals metallurgy. cartography, and computational geometry.[10]

Triangulation Simulator is an application which, when given a set of nodes finds: the Delaunay Triangulation; the Greedy Triangulation; the Triangulation by Otectomy; and the Visibility Graph.  Constrained versions of the algorithm may be run when a set of edge constraints are given which must be present in the final triangulation.

This document describes use of the Triangulation Simulator software.

## 2. System Requirements

A PC class computer with an Intel 486 or Pentium processor, with 8 megabytes of memory, and 1 megabyte of hard drive space is required, running Microsoft Windows 95, Microsoft Windows 98 or Microsoft Windows NT 4.0 operating system.

## 3. Installation

Open a new folder anywhere on your hard drive for Triangulation Simulator Version 1.0 and copy the executable (.exe file) and library (.dll files)  into that folder.

## 4. Execution

Double click on the Triang.exe icon:

![Figure 1: Triangulation simulator icon in a folder](images/fig01-icon.png)

*Figure 1: Triangulation simulator icon in a folder*

Triangulation Simulator 1.0 will begin execution with a new blank document:

![Figure 2: An empty Triangulation Simulator document](images/fig02-empty-document.png)

*Figure 2: An empty Triangulation Simulator document*

## 5. Points Mode and Shortest Path Mode

Points Mode is the default when Triangulation Simulator is executed. To change the mode use the tools menu, or the F10 key for Points Mode, and F11 key for Shortest Path Mode.  The check mark next to Points Mode or Shortest Path Mode in the tools menu tells the user which mode Triangulation Simulator is currently in.

In Points Mode, Triangulation Simulator allows you to:

- plot points on the document using the left mouse button
- plot constrained edges on the document using the right mouse button
In Shortest Path Mode, Triangulation Simulator allows you to:

- find the shortest path in a triangulated mesh by clicking the left mouse button on or near the start node and dragging the mouse pointer to the destination node
Both modes allow the user to triangulate the document.  Upon triangulating a document, the spanning ratio may be found.

## 6. The Toolbar

The tool bar buttons are as follows:

- New document
- Open document
- Save document
- Print document
- About triangulation simulator
- Triangulate points
- Spanning Ratio

## 7. Points mode

Points mode allows you to plot nodes and constrained edges in the document.

Using the left mouse button a node may be plotted anywhere on the screen.  To plot a constrained edge, first plot a node using the left mouse button.  Using the mouse move to where the end node of the constrained edge will be placed and press the right mouse button.  A green edge signifies a constrained edge.

![Figure 3: Four nodes and a constrained edge](images/fig03-nodes-and-constrained-edge.png)

*Figure 3: Four nodes and a constrained edge*

## 8. Triangulating the nodes

Nodes can be triangulated using six algorithms:  Delaunay, Constricted Delaunay, Greedy, Constricted Greedy, Triangulation by Otectomy and Constricted Triangulation by Otectomy.  A seventh option finds the Visibility Graph for nodes and constrained edges.  Each of these algorithms has it’s unique properties.

### 8.1 Triangulating the nodes

Plot some points on the document, for example:

![Figure 4: Nodes in a document](images/fig04-nodes.png)

*Figure 4: Nodes in a document*

A triangulation may be invoked by using the triangulation button on the tool bar, by the Triangulate Points option in the tool menu, or by pressing the F9 key.

Once selected the following dialog box will be shown:

![Figure 5: The triangulation dialogue box](images/fig05-triangulate-dialog.png)

*Figure 5: The triangulation dialogue box*

Select the algorithm you wish to run and click OK.  The points plotted will be triangulated:

![Figure 6: Triangulated points](images/fig06-triangulated.png)

*Figure 6: Triangulated points*

Using a constricted algorithm with the following point set:

![Figure 7: Nodes with a constrained edge](images/fig07-nodes-with-constraint.png)

*Figure 7: Nodes with a constrained edge*

Yields the following after a regular Delaunay Triangulation:

![Figure 8: Nodes triangulated using a regular triangulation](images/fig08-regular-delaunay.png)

*Figure 8: Nodes triangulated using a regular triangulation*

Using the Constricted Delaunay Triangulation:

![Figure 9: Nodes triangulated using a constrained triangulation algorithm](images/fig09-constrained-delaunay.png)

*Figure 9: Nodes triangulated using a constrained triangulation algorithm*

Note how the constrained algorithm forces the edges that originally crossed the constrained edge in the regular Delaunay triangulation to not cross the constrained edge.  In a triangulation, edges must not cross each other.

The points and edges maybe cleared using the Clear All option in the edit menu.

### 8.2 Triangulation Algorithms

There are three algorithms used to triangulate a set of nodes in Triangulation Simulator.

The Delaunay triangulation algorithm was proved in 1934 by B. Delaunay.[7]  He found that by drawing the dual of a Voronoi diagram a planar triangulation could be produced.  [3]  The properties of the Voronoi diagrams and Delaunay triangulations can be used to produce a simple algorithm, finding the triangulation of a set of nodes.

The algorithm used in Triangulation Simulator is based on these properties.  The algorithm takes three nodes and creates a bounding circle.  If there is no node in the set of all nodes with a point in this circle, a triangle can be formed with the three edges.  A Delaunay triangulation is a fairly good algorithm in that it gives a mesh that is relatively equilateral, avoiding long and thin triangles.[1]

The Greedy triangulation algorithm is a simple algorithm which adds the shortest edge to the list of edges provided that the edge being added does not cross any previously added edge.  The algorithm gives some equilateral, and some long and thin triangles depending on the node set,[11]

Triangulation by Otectomy, or triangulation by ear clipping, triangulates a polygon based on the order nodes are input. The algorithm cuts the polygon in two and triangulates the pieces recursively.  This algorithm gives some equilateral, and some long and thin triangles depending on the node set.[3]

### 8.3 Constrained algorithms

The constrained triangulation algorithms force specific edges to be included in the triangulation.  Simply, if an edge in the regular triangulation crosses a constrained edge, it must be removed.  The algorithms find which edges cross each constrained nodes, calculates which nodes are on which side of the line and triangulates those nodes with the nodes that form the constrained edge, with the same algorithm.

### 8.4 Visibility Graphs

The visibility graph connects each node to every other node in the node array provided they do not cross a constrained edge.  If an edge crosses a constrained edge it is removed.

The visibility graph of a triangulation without constrained edges gives a complete graph where all edges are connected to one another.

## 9. Shortest Path Mode

Shortest Path Mode allows the user to calculate the distance between two points.  The distance between two points are displayed as if a straight line were used, and by using the edges in the document.

To select Shortest Path Mode use the F11 key or select Shortest Path mode in the tools menu.

### 9.1 The Shortest Path

To find the shortest path from one node to another, click close to or on an arbitrary node.  Hold the left mouse button and drag the mouse towards an end node.  A thick blue line will display to the user the start and end node being selected.

The length of the straight line, and the length of the shortest path based on the edges in the triangulation will be displayed in the distance dialogue box.  All distances are in number of pixels.  The straight line and shortest path are drawn in a thin blue line and the start and end nodes are displayed in magenta.

![Figure 10: Triangulated nodes and the shortest path between two points](images/fig10-shortest-path.png)

*Figure 10: Triangulated nodes and the shortest path between two points*

![Figure 11: Distance dialogue box](images/fig11-distances-dialog.png)

*Figure 11: Distance dialogue box*

The points, edges and shortest path maybe cleared using the Clear All option in the edit menu.

## 10. Spanning Ratio

The spanning ratio for triangulations is calculated by taking the length of all shortest paths for a given triangulation, dividing it by the length of the shortest path in the visibility graph and returning the largest value.

![Figure 12: Triangulated nodes and their spanning ratio](images/fig12-spanning-ratio.png)

*Figure 12: Triangulated nodes and their spanning ratio*

The spanning ratio represents how closely a regular triangulation approximate the complete graph of a given set of nodes.  For a constrained versions of this problem, this ratio shows how close the constrained triangulation approximates the visibility graph.

To get the spanning ratio of a graph, select Spanning Ratio from the tools menu, or press F12 on the keyboard.

## 11. Printing

### 11.1 Print Preview

Documents may be previewed before printing by selecting the file menu and print preview

### 11.2 Print Setup

Print setup allows the user to setup options for printing the document.

### 11.3 Printing a Document

Documents may be printed by clicking on the printer icon on the tool bar or by selecting the file menu and print.

## 12. Files

### 12.1 Save and Save As

Node and edge sets can be saved for later retrieval using save and save as in the file menu or by using the save file tool bar button

### 12.2 Open

Node and edge sets can be retrieved using open in the file menu or by using the open file tool bar button.

### 12.3 New

A new document may be started using new in the file menu or by using the new document tool bar button.

## 13. About

Information about Triangulation Simulator 1.0 can be found by selecting About Triangulation option in the help menu or by selecting the about tool bar button.

## 14. Closing and Exiting

A document may be closed by selecting the close button in the top right corner of the document’s window or by selecting close from the file menu.

Triangulation Simulator may be exited by selecting the close button in the top right corner of the application window, or by selecting exit from the file menu.
