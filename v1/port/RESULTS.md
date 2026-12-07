# How the 1998 bugs affect the spanning ratio

Random integer point sets in the 1998 document (points at least 12 units apart, as if placed by hand), 6 per row (mean spanning ratio).
**A** = 1998 code as built (faithful port). **B** = same code with only the node-ID bug fixed.
**C** = correct: exact triangulation and exact visibility graph (v3 library).

## Regular triangulations (cf. Table 3.1)

| Nodes | Delaunay A | Delaunay C | Greedy A | Greedy C |
|---:|---:|---:|---:|---:|
| 10 | 1.2161 | 1.2161 | 1.2512 | 1.2512 |
| 25 | 1.3025 | 1.3025 | 1.3264 | 1.3264 |
| 50 | 1.3132 | 1.3039 | 1.4596 | 1.4596 |
| 100 | 1.5457 | 1.3589 | 1.5262 | 1.5262 |
| 200 | 1.8086 | 1.3603 | 1.5228 | 1.5228 |

## Constrained triangulations (cf. Table 3.2)

| Nodes | Constraints | Cutting across | Delaunay A | Delaunay B | Delaunay C | Greedy A | Greedy B | Greedy C |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 20 | 0 | – | 1.3043 | 1.3043 | 1.3043 | 1.3483 | 1.3483 | 1.3483 |
| 20 | 4 | 46% | 3.0129 | 1.2888 | 1.2979 | 3.1691 | 1.3181 | 1.3314 |
| 20 | 10 | 32% | 3.4164 | 1.2636 | 1.2765 | 3.4282 | 1.2908 | 1.2908 |
| 50 | 0 | – | 1.3181 | 1.3181 | 1.3181 | 1.4453 | 1.4453 | 1.4453 |
| 50 | 4 | 42% | 1.5237 | 1.3069 | 1.3069 | 1.5177 | 1.4427 | 1.4427 |
| 50 | 10 | 38% | 2.0583 | 1.3052 | 1.3052 | 1.6462 | 1.4410 | 1.4410 |
| 50 | 28 | 38% | 2.3425 | 1.3033 | 1.3033 | 1.9138 | 1.3859 | 1.4049 |
| 200 | 0 | – | 3.0033 | 3.0033 | 1.3758 | 1.5170 | 1.5170 | 1.5170 |
| 200 | 19 | 36% | 3.0823 | 3.0017 | 1.3732 | 1.8421 | 1.5170 | 1.5170 |
| 200 | 38 | 36% | 3.0823 | 3.0017 | 1.3732 | 1.9197 | 1.5170 | 1.5070 |

## Constraints along existing Delaunay edges (Delaunay only)

| Nodes | Constraints | Delaunay A | Delaunay B | Delaunay C |
|---:|---:|---:|---:|---:|
| 20 | 0 | 1.3043 | 1.3043 | 1.3043 |
| 20 | 4 | 1.2946 | 1.2946 | 1.2946 |
| 20 | 10 | 1.2885 | 1.2885 | 1.2885 |
| 50 | 0 | 1.3181 | 1.3181 | 1.3181 |
| 50 | 4 | 1.3052 | 1.3052 | 1.3052 |
| 50 | 10 | 1.3052 | 1.3052 | 1.3052 |
| 50 | 28 | 1.2984 | 1.2984 | 1.2984 |

