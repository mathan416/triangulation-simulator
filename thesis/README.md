# A Comparison of the Spanning Ratio of Delaunay and Greedy Triangulations

**Carleton University School of Computer Science**
A Comparison of the Spanning Ratio of Delaunay and Greedy Triangulations
Prepared as a requirement for 95.495: Honours Project

Author: Iain Bennett
Academic Advisor: Prosenjit K. Bose, School of Computer Science, Carleton University
Date: April 13th, 1998

---

*Transcribed in full from the printed copy, as written: wording, spelling and punctuation are kept,
including the original's slips. The figures are photographs of the printed pages. Appendices A and B were not photographed and are not
included. Notes added in 2026 are at the end, under [Notes (2026)](#notes-2026), and are not
part of the thesis.*

---

## Abstract

A triangulation of a set of nodes is a mesh of triangles created between nodes. An arbitrary
triangulation algorithm could be used, however a "good" triangulation is one where a triangular grid
is as equilateral as possible in order to avoid long and thin triangles [De Floriani et al, 1983].

The aim of this report is to compare how well triangulations approximate the visibility graph using
the spanning ratio. An application was specifically written to triangulate a set of nodes and
calculate the spanning ratio. In the first set of results, data sets are triangulated using Delaunay
and Greedy triangulation algorithms, and the spanning ratio is calculated and compared as the number
of nodes increase. In the second set of results, data sets are triangulated using constrained
Delaunay and Greedy triangulation algorithms, the spanning ratio is calculated and compared as the
number of nodes and constrained edges increase.

The hypothesis states that the spanning ratio should increase if: the mesh is stretched; and as more
nodes and triangles are formed. The spanning ratio could increase or decrease depending on the set of
constrained edges involved in the triangulation. The results indicate that the spanning ratio of the
regular triangulation data set increase when a mesh is stretched, and as more nodes are added. In the
case of the constrained triangulation data set, the overall spanning ratio increased with the number
of nodes, and the spanning ratio decreased with a constant number of nodes, and an increase in the
number of constrained edges.

## 1. Introduction

A triangulation of a set of nodes is a mesh of triangles created between nodes. An arbitrary
triangulation algorithm could be used, however a "good" triangulation is one where a triangular grid
is as equilateral as possible, in order to avoid long and thin triangles [De Floriani et al, 1983].

Applications for triangulations include digital surface modeling and simulation, geographical data
processing, computer aided design [De Floriani et al, 1983], simulation of the growth of crystals
metallurgy, cartography, and computational geometry [Krämer,1995].

The aim of this report is to compare the spanning ratio of two triangulation algorithms in regular and
constrained form, given the same data set. Initially, this report will give a brief introduction to
the concept of triangulations, followed by a more in-depth discussion of the ideas of the algorithms
chosen and their implementation. Secondly, the results of various triangulation algorithms, using a
number of node sets, will be compared using the spanning ratio, in an attempt to try and see how well
these sets approximate the visibility graph.

These approximations are calculated using an application written specifically for this paper. This
application, Triangulation Simulator, finds regular and constrained versions of the Delaunay
Triangulation method, the Greedy Triangulation method, and Triangulation by Otectomy; and calculates
the spanning ratio. The spanning ratio is a value that represents how closely a triangulated mesh
approximates the visibility graph by forming a ratio from the maximum over all nodes of the length of
the shortest path in the triangulation divided by the length of the shortest path in the visibility
graph.

## 2. Algorithms

### 2.1 Triangulation Algorithms

There are three algorithms used to triangulate a set of nodes in Triangulation Simulator, two of
which are studied in this paper due to the nature of these algorithms.

The Delaunay triangulation algorithm was proved in 1934 by B. Delaunay. He found that by drawing the
dual of a Voronoi diagram a planar triangulation could be produced [Midtbø, 1993]. The properties of
the Voronoi diagrams and Delaunay triangulations can be used to produce a simple algorithm, finding
the triangulation of a set of nodes. This triangulation is a fairly good algorithm in that it gives a
mesh that is relatively equilateral, avoiding long and thin triangles [De Floriani et al, 1983].

The Greedy triangulation algorithm is a simple algorithm which adds the shortest edge to the list of
edges provided that the edge being added does not cross any previously added edge [Dickerson, 1994].
The algorithm gives a fairly good triangulation giving a relatively equilateral mesh.

#### 2.1.1 Delaunay Triangulation

The Delaunay Triangulation algorithm implemented is an O(n⁴) algorithm based on an algorithm found in
a Java based application written by Geoff Leach of the Royal Melbourne Institute of Technology.

The algorithm takes three nodes at a time from the array of nodes and creates a circle. Using a fourth
node, the algorithm checks to see if the fourth node is contained within the circle. If it is then
the three nodes used to create the circle cannot be used to form a triangle. If there are no nodes
contained within the defined circle, then the three nodes can be used to form a triangle [Leach,
1996].

There are problems with the algorithm implemented. In a few cases, edges are crossed or missing. This
may be a problem with implemented circle object, in particular, within the method which detects
whether or not a point is inside a circle. Improvements to the running time of this algorithm exist.
There are algorithms that run in O(n²) and O(n³) time using helper functions. Other optimizations also
come from the use of data structures [Shewchuck, 1996]. A divide and conquer algorithm is the fastest
and a sweepline algorithm close behind [Su, 1995]. There are also flipping algorithms, and incremental
construction algorithms [Krämer,1995].

The O(n⁴) algorithm was chosen to make the source code easier to read for students studying
algorithms. Like the intention of Geoff Leach's Applet, it also demonstrates to students the need for
fast and efficient algorithms.

#### 2.1.2 Greedy Triangulation

The Greedy triangulation adds edges in order from the shortest to the largest provided that any added
edge does not cross an edge previously added [Dickerson et al, 1994].

The algorithm implemented is an O(n²) algorithm which uses a complete graph algorithm to find every
possible edge that could be used in the triangulation. The edges are then sorted by increasing
distance using a quicksort algorithm. Each edge is then added to the array of edges in the
triangulation provided they do not cross another edge existing in the array.

Searching for a efficient algorithm for computing the Greedy triangulation goes back to at least 1970.
Most of the improvements are related to better data structures, and faster edge crossing detection
[Dickerson et al, 1994].

#### 2.1.3 Constrained Triangulation Algorithms

The constrained triangulation algorithms force specific edges to be included in the triangulation.
If an edge in the regular triangulation crosses a constrained edge, it must be removed. The offending
edge is removed and the nodes of the edges on either side of the constrained edge, along with the end
nodes of the constrained edge are triangulated.

The constrained triangulation algorithms implemented use a triangulation method, whether it is the
Delaunay, or Greedy Triangulation methods. The algorithm then iterates through the arrays of
constrained edges and regular edges to find and eliminate edges that cross.

For each edge that crosses a constrained edge, the end nodes are determined to be on either side of
the constrained edge. The nodes on both sides are triangulated with the end nodes of the constrained
edge, giving a sub-triangulation in the triangulation with none of the edges crossing the constrained
edge.

When using the constrained Delaunay triangulation algorithm, only those with simple constrained edges
will give a proper constrained triangulation. In particular, as shown in Fig. 2.1, when edges around a
section are concave in the regular triangulation, the constrained Delaunay triangulation is correct.
When edges around a section are convex in the regular triangulation, the constrained Delaunay
triangulation is incorrect. The algorithm only triangulates the end nodes of the edges that cross any
constrained edges present in a given triangulation. It does not take into account surrounding edges
and nodes that cross the newly added edges triangulated around the constrained edge. This problem
could be fixed by repeating the constrained triangulation algorithm for any edges that cross an edge
added during the triangulation involving a constrained edge. This problem does not affect the Greedy
triangulation.

![Figure 2.1: Good and bad constrained Delaunay triangulations](images/fig-2-1.jpg)

*FIGURE 2.1: Good and bad constrained Delaunay triangulations*

An efficient means of finding edges that cross could be used to make the algorithm more efficient.
The current algorithm is O(n·m) where n is the number of edges in the regular triangulation and m is
the number of constrained edges added.

### 2.2 Other Algorithms

There are a number of support algorithms used including sorting, and crossing detection algorithms.
If any one of these algorithms is slow, it can affect the whole triangulation process by increasing
the running time significantly.

#### 2.2.1 Sorting Algorithms

Sorting algorithms are very important, especially within the Greedy Triangulation algorithm. The
choice of algorithm can affect the running time significantly.

In order to triangulate over 200 nodes, the bubble sort algorithm would take a significant amount of
time to sort edges by weight or length in the triangulation. Using a quicksort algorithm, the run time
of sorting 200 edges is significantly reduced.

In the bubble sort algorithm, using two loops, every element in an array is compared to each other
sequentially. If an element is larger or smaller than another, then it is either left alone, or
swapped with the element it is being compared to. Using this approach, a bubble sort algorithm runs
in O(n²) time [Cormen et al, 1990].

Given 200 nodes, there can be 19,900 edges in the complete graph. If the algorithm iterates through
every edge comparing the weight of each edge and swapping edges, there are 396,010,000 possible
comparisons and swaps.

The quicksort is a recursive algorithm splitting an array by using a random pivot element. The pivot
element is placed in the correct place by placing elements on the appropriate side, unsorted. The
algorithm recurses on the two arrays eventually sorting the complete array [Anon., 1998].

A quicksort algorithm runs in O(n lg n) time in the average case, and O(n²) in the worst case [Meng,
1997]. If the algorithm iterates through every edge comparing the weight of each edge and swapping
edges, there are between 196,979 and 396,010,000 possible comparisons and swaps in the average case,
and worst case respectively, making it a considerably better choice for a sorting algorithm [Anon.,
1998].

A quicksort algorithm was therefore implemented to assist in sorting edges by weight, in this case the
length of the edge, a necessary part of the Greedy triangulation algorithm.

#### 2.2.2 Complete and Visibility Graphs

The complete graph algorithm, iterates through the array of nodes and connects each node to every
other node so that there is only one edge between each node. The visibility graph connects each node
to every other node in the node array provided the new edge does not cross a constrained edge. If an
edge crosses a constrained edge it is removed. A complete graph is formed if there are no constrained
edges in a visibility graph [Bose, 1998]. The visibility graph is used in calculating the spanning
ratio of a triangulation.

The algorithm presented uses the complete graph algorithm to form all of the possible edges in the
visibility graph. All of the possible edges and constrained edges, if any, are compared. If an edge
crosses a constrained edge, that edge is removed. If there are no constrained edges, the user is left
with a complete graph.

The complete graph algorithm runs in O(n²) time where n is the number of nodes in the algorithm. The
visibility graph algorithm runs in O(n·m) time where n is the number of edges in the complete graph,
and m is the number of constrained edges.

#### 2.2.3 Dealing with Line Segments that Cross

The problem of dealing with line segments that cross can be accomplished easily using linear geometry.
By solving two linear equations in the slope-intercept form and checking to see if the node falls
between the line segments, it can be determined if two lines cross and the node at which the two
lines cross. This method is messy and prone to error as there are many basis cases [O'Rourke, 1994].

An easier method is to use a signed-area approach. An area method returns a signed area of a triangle
described by three nodes. A node can be determined to be left or right of, or collinear to a line
segment by the value returned by the area method as illustrated in Fig. 2.2. If the area is zero, the
node is on a line segment. A positive value means the node is left of an edge. A negative value means
the node is to the right of an edge [O'Rourke, 1994].

![Figure 2.2: Signed-area approach for finding the placement of a node](images/fig-2-2.jpg)

*FIGURE 2.2: Signed-area approach for finding the placement of a node*

A method for determining proper intersection determines if two lines intersect at a node interior to
both line segments, provided that no three of the four end nodes are collinear. Fig. 2.3 shows a
proper intersection of the line segments ***ab*** and ***ef***. Improper intersection occurs when an
end node of one segment lies on the other line segment. Fig. 2.3 also shows an improper intersection
of the line segments ***ab*** and ***cd*** [O'Rourke, 1994]. An algorithm for checking if two line
segments cross checks the properties of proper and improper intersection.

![Figure 2.3: Proper and improper intersection](images/fig-2-3.jpg)

*FIGURE 2.3: Proper and improper intersection*

The code to determine if a line segment intersects another using this signed-area approach is much
easier to read than determining intersection using the slope intercept form.

#### 2.2.4 Shortest Path

The shortest path algorithm implemented is based on Floyd and Warshall's algorithm for the shortest
path problem as shown by Xiannong Meng. Floyd and Warshall's algorithm for the shortest path problem
uses three - two dimensional arrays: a matrix of costs of traversing an edge which produces a matrix
of lengths of shortest paths, and a matrix which gives the shortest path for all starting and ending
nodes [Meng, 1997]. The arrays are indexed by integers representing the subscript of the nodes in the
array of nodes.

The algorithm presented is O(n³). The algorithm compares the length of two edges - one straight edge
between nodes, and two edges compounded. If the length of the two compounded edges is smaller than
the single edge then the length of the longer edge is set to the new length of the smaller compounded
edge.

Given the start and end nodes, the algorithm knows the subscript of each node in the array of nodes.
The subscripts are used to denote where the node weights are placed in the shortest path matrix. The
rows of the matrices represent the starting nodes. The columns of the matrices represent the end
nodes. To find the shortest path between two nodes, the value at the start node's row subscript, and
end node's column subscript is the pointer to the next node in the path. The algorithm follows each
subscript recursively until it hits a value of -1 where the algorithm ends.

Floyd and Warshall's algorithm is a much simpler approach to finding the shortest path between two
nodes, but Dijkstra's algorithm could be much faster. The Floyd and Warshall algorithm calculates the
entire path matrix and can use previously calculated information to assist in finding new shortest
paths. Since Dijkstra's algorithm does not calculate unnecessary information such as the shortest
path between all nodes, it runs much faster [Jayaweera, 1996]. However, the advantage in using Floyd
and Warshall's algorithm is the ability to calculate all shortest paths once. This saves time later
and is particularly useful in calculating the spanning ratio

#### 2.2.5 Spanning Ratio

The spanning ratio of the regular triangulation approximates the complete graph of a given set of
nodes since the visibility graph of a triangulation with no constrained edges gives the complete
graph. For constrained versions of this problem, this ratio shows how close the constrained
triangulation approximates the visibility graph. The closer the spanning ratio of a graph is to 1.00,
the closer the graph approximates the visibility graph. For Delaunay triangulations, the maximum value
possible is π/2 [Bose, 1998]. A triangulation consisting of three nodes is also a complete graph of
three nodes. The spanning ratio of such a graph is 1.00.

The spanning ratio is calculated by taking the length of all shortest paths for a given triangulation,
dividing it by the length of the shortest path in the visibility graph. After all such values are
calculated, the largest value determined is returned. In it's present form, the algorithm used in
Triangulation Simulator is O(n²).

## 3. Testing

### 3.1 Hypothesis

This paper discusses the interaction between triangulated meshes and the spanning ratio of the
triangulated mesh. Various sets of nodes are created and then triangulated using the Delaunay and
Greedy algorithms. The spanning ratio is found and compared.

The spanning ratio should increase if: the mesh is stretched; and as more nodes and triangles are
formed. The spanning ratio could increase or decrease depending on the set of constrained edges
involved in the triangulation.

As the mesh is stretched, the shortest path in the triangulation grows faster than the length of the
shortest path between two nodes in the visibility graph.

When more nodes are added, and triangles are formed, there are more nodes available to form the
visibility graph. As more nodes are added, the farther the triangulated mesh is from approximating
the visibility graph since there are potentially more possible nodes to connect.

As constrained edges are added that are not part of the regular triangulation, a minimum of one edge
in the regular triangulation is affected depending on the triangulation used. The more edges in the
regular triangulation that are affected, the more potential for the spanning ratio to increase, or
decrease. Depending on the shortest path involved in calculating the spanning ratio, an increase or
decrease in the length of the shortest path may occur as this shortest path is forced to find an
alternate route through the triangulated mesh. This shortest path may be longer or shorter than the
original, therefore leading to an increase or decrease in the spanning ratio.

### 3.2 Testing and Results

As stated in the introduction, the idea behind this project is to create an environment where a user
can insert a series of nodes and constrained edges, and then be able to triangulate them using
various algorithms. Following that, the spanning ratio of the triangulation can be determined.

Initially, basis cases were developed with three and four nodes each to check the algorithms and to
create datasets. Following this, more datasets were created, some with random nodes, and some with
set patterns.

As the datasets grew bigger, it grew apparent that faster algorithms were required in order to
perform the triangulation and other calculations efficiently. The Greedy triangulation algorithm, the
spanning ratio algorithm, the complete graph algorithm and the shortest path algorithm all suffered
from slow speeds.

The Greedy triangulation used a slow bubble sort algorithm. This algorithm was replaced with a
recursive quicksort algorithm and a significant reduction in processing time was observed.

The Spanning Ratio was slow as a result of slow support methods. In particular, the complete graph
algorithm was initially an O(n²) algorithm, which created two edges between every node and then
deleted the extra edges. With a large dataset this was incredibly inefficient. A new complete graph
algorithm was developed that created one edge between every node without requiring any deletion.

The Spanning Ratio algorithm had problems due to the inefficiency of the shortest path algorithm. In
order to populate the costs of traveling between nodes, the initial algorithm required n²·m
iterations, where n is the number of nodes and m is the number of edges. The running time of this
algorithm was O(n²·m). To speed this algorithm up, each node knows it's index in the array of nodes.
This aids in populating the matrix of costs of traveling between nodes and reduces the number of
iterations to m. The algorithm now runs in O(n³)

After implementing fixes to the algorithms, each dataset was triangulated using the Delaunay and
Greedy algorithms. Following this, the spanning ratio for each algorithm was calculated, and the
results for Regular and Constrained versions of the triangulation algorithms are shown in the tables
below.

#### 3.2.1 Regular Triangulations

*TABLE 3.1: Regular Triangulations results*

| Figure | Number of Nodes | Spanning Ratio: Delaunay | Spanning Ratio: Greedy |
|---|---:|---:|---:|
| A-1.1 | 4 | 1.34232 | 1.34232 |
| A-1.2 | 4 | 1.27831 | 1.27831 |
| A-1.3 | 4 | 1.30133 | 1.30133 |
| A-1.4 | 4 | 1.24277 | 1.24277 |
| A-1.5 | 4 | 1.30133 | 1.30133 |
| A-1.6 | 4 | 1.24277 | 1.24277 |
| A-1.7 | 10 | 1.2602 | 1.2602 |
| A-1.8a, A-1.8b | 10 | 1.21887 | 1.23411 |
| A-1.9 | 10 | 1.13862 | 1.13862 |
| A-1.10 | 15 | 1.25473 | 1.25473 |
| A-1.11a, A-1.11b | 15 | 1.17099 | 1.18077 |
| A-1.12a, A-1.12b | 15 | 1.32483 | 1.37423 |
| A-1.13a, A-1.13b | 20 | 1.31684 | 1.37598 |
| A-1.14a, A-1.14b | 20 | 1.30418 | 1.30418 |
| A-1.15 | 20 | 1.22788 | 1.22788 |
| A-1.16a, A-1.16b | 25 | 1.30303 | 1.34301 |
| A-1.17a, A-1.17b | 25 | 1.35861 | 1.35861 |
| A-1.18a, A-1.18b | 25 | 1.25771 | 1.25771 |
| A-1.19a, A-1.19b | 50 | 1.36028 | 1.40619 |
| A-1.20a, A-1.20b | 50 | 1.33567 | 1.33567 |
| A-1.21a, A-1.21b | 100 | 1.37891 | 1.43523 |
| A-1.22a, A-1.22b | 100 | 1.37725 | 1.47145 |
| A-1.23a, A-1.23b | 200 | 1.39443 | 1.43043 |
| A-1.24a, A-1.24b | 300 | 1.38593 | 1.43129 |
| A-1.25a, A-1.25b | 400 | 1.36833 | 1.48512 |
| A-1.26a, A-1.26b | 500 | 1.4945 | 1.52695 |

#### 3.2.2 Constrained Triangulations

*TABLE 3.2: Constrained Triangulations results*

| Figure | Number of Nodes | Number of Constrained Edges | Spanning Ratio: Delaunay | Spanning Ratio: Greedy |
|---|---:|---:|---:|---:|
| A-2.1 | 4 | 0 | 1.29669 | 1.29669 |
| A-2.2 | 4 | 1 | 1 | 1 |
| A-2.3a, A-2.3b | 8 | 0 | 1.29669 | 1.29669 |
| A-2.4a, A-2.4b | 8 | 1 | 1.09307 | 1.1038 |
| A-2.5 | 8 | 1 | 1.03458 | 1.03458 |
| A-2.6 | 8 | 2 | 1.29669 | 1.29669 |
| A-2.7 | 8 | 4 | 1.02259 | 1.02259 |
| A-2.8 | 20 | 0 | 1.35055 | 1.35055 |
| A-2.9a, A-2.9b | 20 | 4 | 1.17343 | 1.17343 |
| A-2.10 | 20 | 4 | 1.17343 | 1.17343 |
| A-2.11 | 20 | 10 | 1.14691 | 1.14691 |
| A-2.12a, A-2.12b | 50 | 0 | 1.34577 | 1.39784 |
| A-2.13a, A-2.13b | 50 | 4 | 1.34577 | 1.39691 |
| A-2.14a, A-2.14b | 50 | 10 | 1.24983 | 1.39784 |
| A-2.15 | 50 | 28 | 1.15336 | 1.15336 |
| A-2.16a, A-2.16b | 200 | 0 | 1.37999 | 1.52095 |
| A-2.17a, A-2.17b | 200 | 19 | 1.37999 | 1.52095 |
| A-2.18a, A-2.18b | 200 | 38 | 1.37999 | 1.52095 |
| A-2.19a, A-2.19b | 200 | 46 | 1.34948 | 1.52095 |
| A-2.20a, A-2.20b | 500 | 0 | 1.37999 | 1.53772 |
| A-2.21a, A-2.21b | 500 | 85 | 1.37641 | 1.52095 |

### 3.3 Discussion

The spanning ratio is calculated by taking the maximum over all nodes of the length of all shortest
paths for a given triangulation, and dividing it by the length of the shortest path in the visibility
graph. If no edges are different between the Delaunay and Greedy triangulations, then there is no
change in the spanning ratio. As more edges differ between the Delaunay and Greedy triangulations,
the higher the chance that the spanning ratio will increase.

#### 3.3.1 Regular Triangulations

Based on the data sets used, as the number of nodes increased, the spanning ratio for both the
Delaunay and Greedy triangulations increased. Data supporting this can be seen in Table 3.1, where
going from a 10 node triangulation to a 500 node triangulation gives a spanning ratio of 1.13862 for
a Delaunay and Greedy triangulation, to 1.4945 for Delaunay triangulations, and 1.52595 for Greedy
Triangulations. This is also supported in Fig. 3.1 below where the magenta and blue nodes represent
the spanning ratio and number of nodes pair for the Greedy triangulation and Delaunay Triangulation
respectively. In most cases the spanning ratio of the Greedy triangulations was the same or larger
than that of the Delaunay triangulations.

![Figure 3.1: Spanning Ratio by Number of Nodes](images/fig-3-1.jpg)

*FIGURE 3.1: Scatter graph of data collected from Table 3.1.
This graph illustrates the increase in the spanning ratio as the number of nodes increase*

As a triangulation was stretched by height and width, the spanning ratio increased. This is
illustrated in Table 3.1 and Fig. A-1.1 through Fig. A-1.6, where going from a triangulation with
smaller edges to a triangulation with larger edges yields an increase in the spanning ratio.

#### 3.3.2 Constrained Triangulations

Based on the data sets used, as the number of nodes increased, the spanning ratio for both the
Delaunay and Greedy triangulations increased. As the number of constrained edges increased within
each set of nodes, the spanning ratio decreased. The spanning ratio of the Greedy triangulations was
the same or larger than the spanning ratio for Delaunay triangulations. These trends are illustrated
in Fig. 3.2 where the over all spanning ratio increase steadily with the number of nodes. The yellow
and blue bars represent the number of nodes and constrained edges in the triangulated mesh. The
magenta and blue nodes represent the spanning ratios of the Greedy and Delaunay triangulations for
each item from Table 3.2.

![Figure 3.2: Spanning Ratio, Number of Nodes and Constrained Edges](images/fig-3-2.jpg)

*FIGURE 3.2: Scatter and bar graph of data collected from Table 3.2.
This graph illustrates the increase in the spanning ratio as the number of nodes
and number of constrained edges increase*

Within each set of triangulations with the same number of nodes, the spanning ratio decreased with
increasing numbers of constrained edges. This is apparent in Table 3.2 where, for a 50 node
triangulation, the Delaunay and Greedy triangulations decreased from a spanning ratio of 1.34577 with
0 edges, to a spanning ratio of 1.15336 with 28 edges.

In Table 3.2, and Fig. 3.2, the data sets with 200 nodes show that simply adding constrained edges does
not guarantee a change in the spanning ratio. Since only one pair of nodes define the shortest path
which is used to calculate the spanning ratio, the larger a set of nodes, the lower the chance that
the shortest path used to calculate the initial spanning ratio is subdivided by a constrained edge.

## 4. Conclusion

The aim of this report is to compare the spanning ratio of two triangulation algorithms in regular and
constrained form, given the same data set. The hypothesis stated that the spanning ratio should
increase if: the mesh is stretched; and as more nodes and triangles are formed. The spanning ratio
could increase or decrease depending on the set of constrained edges involved in the triangulation.
The results indicate that the spanning ratio of the regular triangulation data set increase when a
mesh is stretched, and as more nodes are added. In the case of the constrained triangulation data
set, the overall spanning ratio increased with the number of nodes, and the spanning ratio decreased
with a constant number of nodes and an increase in the number of constrained edges. Further research
into the constrained Delaunay and Greedy triangulations could find lower and upper bounds on the
spanning ratio for constricted triangulations.

## References

Bose, P. K., (1998) Private Communication

Cormen, T.H., Leiserson, C. E., Rivest, R. L. (1990) Introduction to Algorithms, MIT Press.

De Floriani, L.; et al. (1983) A Delaunay-Based Method for Surface Approximation, Eurographics '83,
North-Holland., pp. 333-346

Dickerson, M. T.; et al. "Fast Greedy Triangulation Algorithms", Middlebury College, 1994.

Jayaweera, S. (1996) Dijkstra's and The Floyd-Warshall Algorithms, Harvey Mudd College,
`http://www.eng.hmc.edu/clinic/danbury/dijkstra.html`

Krämer , J. (1995) Delaunay triangulation in two and three dimensions", Wilhelm Schickard Institut
für Informatik - Universität Tübingen, `http://www.gris.uni-tuebingen.de/gris/proj/dt/dteng.html`

Leach, G. (1996) Delaunay Triangulation Applet, Royal Melbourne Institute of Technology,
`http://www.cs.rmit.edu.au/~gl/research/comp_geom/delaunay/delaunay.html`

Meng, X. (1997) Network Layer, The University of Texas - Pan American,
`http://www.cs.panam.edu/~meng/Course/CS6345/Notes/chpt-5/node1.html`

Midtbø, T. (1993) Delaunay triangulation, Norwegian Institute of Technology, University of Trondheim,
`http://www.iko.unit.no/tmp/term/node7.html`

O'Rourke, J. (1994) Computational Geometry in C, Cambridge University Press, pp. 1-51

Shewchuck, J. (1996) Ruppert's Delaunay Refinement Algorithm, Carnegie Mellon University,
`http://almond.srv.cs.cmu.edu/afs/cs.cmu.edu/project/quake/public/www/tripaper/triangle2.html`

Su, P.; et al. (1995) A Comparison of Sequential Delaunay Triangulation Algorithms, Proceedings of the
Eleventh Annual Symposium on Computational Geometry, Association for Computing Machinery, pp 61-70.

Anonymous. (1998) Recursion and The Quicksort, La Trobe University,
`http://ironbark.bendigo.latrobe.edu.au/courses/bcomp/c103/sem295/lectures/RecursionQSort6.html.`

## Appendix C: Software

With this project comes three disks:

| Disk | Contents |
|---|---|
| Disk 1 | Executables and Libraries |
| Disk 2 | Documentation |
| Disk 3 | Source Code |

### C-1 Diskette Contents

**Disk 1: Executables and Libraries**

| File | Description |
|---|---|
| readme.txt | Description of what is on the disk |
| Triang.exe | Triangulation Simulator executable |
| mfc40.dll | Microsoft Foundation Classes dynamic link library |
| msvcrt40.dll | Microsoft dynamic link library |

**Disk 2: Documentation**

| File | Description |
|---|---|
| readme.txt | Description of what is on the disk |
| soft.doc | Software documentation in Word 95 format |
| soft.txt | Software documentation in ASCII text format |
| prog.doc | Programming documentation in Word 95 format |
| prog.txt | Software documentation in ASCII text format |

**Disk 3: Source Code**

| File | Description |
|---|---|
| readme.txt | Description of what is on the disk |
| carleton_logo.bmp | Carleton University logo bitmap file |
| ChildFrm.cpp | CChildFrm class C++ source code |
| ChildFrm.h | CChildFrm class header file |
| DistanceDlg.cpp | Distance dialogue box (CDistanceDlg class) C++ source code file |
| DistanceDlg.h | Distance dialogue box (CDistanceDlg class) header file |
| MainFrm.cpp | CMainFrm class C++ source code |
| MainFrm.h | CMainFrm class header file |
| resource.h | Resource header file |
| SpanningDlg.cpp | Spanning ratio dialogue box (CSpanningDlg class) C++ source code file |
| SpanningDlg.h | Spanning ratio dialogue box (CSpanningDlg class) header file |
| StdAfx.cpp | Source file that includes just the standard includes |
| StdAfx.h | Include file for standard system include files |
| Triang.clw | MFC ClassWizard information file |
| Triang.cpp | CTriangApp class C++ source code |
| Triang.h | CTriangApp class header file |
| Triang.mak | Triangulation Simulator makefile |
| Triang.mdp | Triangulation Simulator project file |
| Triang.ncb | Microsoft C/C++ program database for Triangulation Simulator |
| Triang.rc | Resource files |
| TriangDlg.cpp | Triangulation dialogue box (CTriangDlg class) C++ source code file |
| TriangDlg.h | Triangulation dialogue box (CTriangDlg class) header file |
| TriangDoc.cpp | CNode, CNodeArray, CLink, CConstrainedLink, CCircle, CVector, CTriangDoc C++ source code file |
| TriangDoc.h | CNode, CNodeArray, CLink, CConstrainedLink, CCircle, CVector, CTriangDoc header file |
| TriangView.cpp | CTriangView class C++ source code |
| TriangView.h | CTriangView class header file |
| res\ | Resource subdirectory |
| res\Toolbar.bmp | Toolbar bitmap file |
| res\Triang.ico | Triangulation Simulator icon file |
| res\Triang.rc2 | Triangulation Simulator resource file |
| res\TriangDoc.ico | Triangulation Simulator document icon file |

---

## Notes (2026)

*These notes are not part of the thesis.*

- **Transcription.** Section 3.3.1 quotes the 500-node Greedy value as 1.52595; Table 3.1 prints
  1.52695. Both are kept as printed.
- **The π/2 bound (section 2.2.5).** π/2 was the conjectured worst case for Delaunay triangulations at
  the time. Later work showed Delaunay triangulations can exceed it (Bose, Devroye, Löffler, Snoeyink
  and Verma, *Almost all Delaunay triangulations have stretch factor greater than π/2*, 2011); the best
  known upper bound is just under 1.998 (Xia, 2013).
- **The guides.** The software documentation (`soft.doc`) and programming documentation (`prog.doc`)
  listed under Disk 2 are in [`software-documentation.md`](../v1/docs/software-documentation.md) and
  [`programming-documentation.md`](../v1/docs/programming-documentation.md).
- **The software.** The recovered executable ([`v1/Triang-March1998.exe`](../v1/)) is dated 4 March 1998, an earlier build
  than the one used for the results. The final source (dated up to 31 March 1998) and both manuals were
  later found on a diskette labelled Disk 2, which held the documentation and source together; they
  are in [`v1/source/`](../v1/source/) and [`v1/docs/`](../v1/docs/). The final version has been rebuilt
  from that source as [`v1/Triang.exe`](../v1/build/README.md).
- **The results, rechecked.** The final source's algorithms were ported faithfully, bugs included, and
  run on random point sets like the thesis's ([`v1/port/`](../v1/port/)):
  - The unconstrained results agree with a correct computation: Delaunay about 1.36–1.38 and Greedy
    about 1.50–1.53 at 100–200 points.
  - The 1998 Delaunay occasionally misses an edge (the "crossed or missing" edges of section 2.1.1: its
    circle test uses truncated integer centres), and because the spanning ratio is a maximum over all
    pairs, one missing edge can dominate it.
  - In the constrained algorithms, edges re-triangulated around a constraint are recorded between the
    wrong nodes in the shortest-path matrix. This inflates the ratio when a constraint cuts across the
    triangulation. When constraints lie along existing edges nothing changes, and the ratio falls as
    constraints are added, exactly the trend reported in section 3.3.2. The thesis's values show no
    sign of the bug, so its constraints most likely lay along existing edges, but without the
    Appendix A data sets this cannot be confirmed.
