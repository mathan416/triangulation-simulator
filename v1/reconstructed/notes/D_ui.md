# Fork D — UI layer (App / Frames / View / Dialogs)

Scope: `0x401000–0x404300` and `0x40f160–0x40f420` of `Triang.exe`.
Files: `TriangApp.cpp`, `MainFrm.cpp`, `ChildFrm.cpp`, `TriangView.h/.cpp`, `Dialogs.cpp`.

## Big picture

* Stock AppWizard **MDI** app (MFC 4.0, unoptimised). `CTriangView` derives from **CScrollView**.
* `OnInitialUpdate` → `SetScrollSizes(MM_LOENGLISH, docSize)`; doc size = `CSize(800, 900)` (8" × 9").
  **MM_LOENGLISH: units = 0.01", y axis points up**, so all on-screen points have negative y.
  That explains the negative y values in the saved file `Triang1`.
* Doc template string has no extension/filter, so files save as `Triang1`, `Triang2`… with no extension.
* Printing code (`OnPrint`/`PrintPageHeader`/`OnPreparePrinting`) is copied from the MFC *Scribble* tutorial.

## Interaction model

Mode flag `doc+0x54` (`m_bTriangulateMode`): **1 = Triangulate** (default, set in `OnNewDocument` init `@0x40a391`; menu/F11 → `@0x40a747`), **0 = Shortest Path** (menu/F10 → `@0x40a727`).

| Action | Triangulate mode | Shortest-path mode |
|---|---|---|
| Left press | `m_pNewNode = doc->NewNode()`; SetCapture | Snaps the press to the nearest node → `doc->m_startNode`; draws a cross; SetCapture |
| Mouse move (captured) | nothing | Rubber band from start to the **nearest node** (blue, 2px); "erases" the old band with an olive pen; `m_ptLast = doc->m_endNode = nearest` |
| Left release | Adds a **copy** of the node at the cursor to `doc->m_nodes`; draws a cross; `UpdateAllViews(this,…)` | `m_endNode = m_ptLast`; draws crosses and a line; then `ComputeShortestPaths()` @0x406c0b, `BuildPath(start,end)` @0x407610, `ShowDistances()` @0x407953 (modal **Distances** dialog: Euclidean vs. sum of edge lengths, i.e. dilation; then `UpdateAllViews(NULL)`) |
| Right press | Start of a **constrained edge** = `m_ptLast` (previous placed point, *not* the click); creates a `CConstrainedLink`; SetCapture | nothing |
| Right release | The release point becomes a new node **and** the edge's end; the link is appended to `doc->m_constrainedLinks`; green line drawn | nothing (see D4) |

* There is **no point dragging or deleting**. The only way to remove points is Edit ▸ Clear All (`@0x40a459`).
* Points are not snapped and duplicates are not checked in the UI.
* **Re-triangulation is never automatic.** Adding points does not recompute edges; only Tools ▸ Triangulate Points… (F12 → doc `@0x40a495`, `CTriangulateDlg`) does. The red edges stay stale until then.
* Constrained edges are effectively drawn as a **polyline**: left-click the first vertex, then right-click each subsequent vertex.

### OnDraw @0x401cd5 (colours from `Draw(pDC,r,g,b)` → `RGB(r,g,b)`)
1. `m_nodes` in black.
2. `m_links` (triangulation edges, `CArray<CLink>` at doc+0xc0) in **red**.
3. `m_constrainedLinks` (`CObList` at doc+0xd4) in **green**.
4. Shortest-path mode only, when `m_path` (doc+0xa4) has more than one node: interior path nodes in blue, endpoints in magenta, and the path as a blue polyline.

## Inferred CTriangDoc layout (used by the view; the ctor/dtor @0x403f40/@0x4040c0 fall in this range)

| off | type | name |
|---|---|---|
| 0x54 | int | m_bTriangulateMode |
| 0x58 | CNode | m_lastNode (written by NewNode) |
| 0x68 | CNode | m_startNode (path start) |
| 0x78 | CNode | m_endNode (path end) |
| 0x88 | CNodeArray | m_nodes (`Add` = vtbl+0x14, `NearestPoint` @0x40c082, `IndexOf` @0x40b94d) |
| 0xa4 | CNodeArray | m_path |
| 0xc0 | CArray<CLink,32B> | m_links |
| 0xd4 | CObList | m_constrainedLinks |
| 0xf0 | CSize | m_sizeDoc = (800,900) |
| 0xfc | int | m_nPenWidth = 2 |
| 0x100 | CPen | m_penCur (black, width 2) |
| 0x108 | BOOL | matrices allocated |
| 0x10c | int | matrix dimension n |
| 0x110 | int** | n×n matrix (probably "next/pred" for path reconstruction) |
| 0x114 | float** | n×n distance matrix (read by ShowDistances) |

The dtor frees 0x110/0x114 row by row when 0x108 is set.

## Function table

| Addr | Function |
|---|---|
| 0x401030 | CTriangApp::CTriangApp |
| 0x40110c | CTriangApp::InitInstance |
| 0x4012c9/0x40133c | CAboutDlg ctor / DoDataExchange |
| 0x401390 | CTriangApp::OnAppAbout |
| 0x401724/0x4017d5 | CMainFrame ctor/dtor |
| 0x401875 | CMainFrame::OnCreate |
| 0x401997 | CMainFrame::PreCreateWindow |
| 0x401bcf/0x401c49 | CTriangView ctor/dtor |
| 0x401cb1 | CTriangView::PreCreateWindow |
| 0x401cd5 | CTriangView::OnDraw |
| 0x402147 | OnPreparePrinting |
| 0x402185/0x40219d | OnBeginPrinting/OnEndPrinting (empty) |
| 0x4021b5 | OnLButtonDown |
| 0x40256f | OnRButtonDown |
| 0x4026c0 | OnLButtonUp |
| 0x402b46 | OnUpdate (Invalidate) |
| 0x402b68 | OnInitialUpdate |
| 0x402bb6 | OnPrint |
| 0x402c81 | PrintPageHeader |
| 0x402cfc | OnRButtonUp |
| 0x402fb9 | OnMouseMove |
| 0x403b00/0x403b8e | CDistanceDlg ctor / DDX (float ×2) |
| 0x403cb0/0x403d34 | CTriangulateDlg ctor / DDX |
| 0x403d88–0x403e48 | CTriangulateDlg radio handlers (method = 1,2,0,3,4,5,6) |
| 0x403f40/0x4040c0 | CTriangDoc ctor/dtor |
| 0x4042c6 | CTriangDoc::OnNewDocument |
| 0x40f160–0x40f3c0 | CChildFrame (stock) |
| helpers | 0x4032f0 GetDocument, 0x4033c0 GetSize, 0x403410 CArray<CLink> ElementAt, 0x403440/0x403460 CObList GetHeadPosition/GetNext, 0x4037e0 CPen::CreatePen, 0x403820 DPtoLP, 0x403850 MoveTo, 0x403880 LineTo, 0x403990 Invalidate, 0x4039c0 GetCapture, 0x4039e0 SetCapture |

Inferred MFC40 ordinals: #5124 CDC::SelectObject(CPen*), #3784 MoveTo, #3630 LineTo, #285 CClientDC ctor, #545 CClientDC dtor, #5607 UpdateAllViews, #957 CObList::AddTail, #2199 CDialog::DoModal, #315 CDialog ctor(UINT,CWnd*), #2068 DDX_Text(float&), #5429 CScrollView::SetScrollSizes, #5487 CDC::SetWindowOrg, #5465 CDC::SetTextAlign, #729/#731 operator new/delete.

## BUGS

**D1 — Shortest path: clicking without dragging, or with no nodes, reads outside the distance matrix (likely crash). Confidence: high.**
* `OnLButtonDown @0x4024ca`: `m_ptLast = point` stores the **raw** click, not the snapped node `pt`.
* Only `OnMouseMove @0x40314c` replaces it with a snapped node, and only when the nearest node differs from `m_ptLast`.
* `OnLButtonUp @0x4028bf` then sets `m_endNode = m_ptLast`. A press-and-release without moving makes the end point a non-node.
* `CNodeArray::IndexOf @0x40b94d` returns `-1` on a miss (`@0x40ba2d`). `ShowDistances @0x407a36` then indexes `m_ppDist[i][-1]` with no check; `BuildPath @0x407610` matches by exact `CPoint==` too.
* Also: `NearestPoint @0x40c082` starts with `best = 32768.0f` and leaves the result `CPoint` **uninitialised**. With 0 nodes the start/end are garbage, giving the same failure. Releasing outside the window gives the same failure too.
* Fix: `m_ptLast = pt;` in `OnLButtonDown`; return early when `m_nodes.GetSize()==0`; check `IndexOf()<0` in the doc.

**D2 — Shortest path is drawn as a closed loop. Confidence: high.**
`OnDraw @0x402039–0x402081` calls `LineTo(m_path[0])` after the polyline loop. This adds a straight chord from the end node back to the start, so the drawing looks like a cycle and suggests a non-existent edge.
Fix: delete the final `GetAt(0)/LineTo`.

**D3 — A constrained edge starts from the wrong or uninitialised point. Confidence: high.**
* `OnRButtonDown @0x4025f2` uses `m_ptLast`, not the right-click position (that `point` is converted by DPtoLP but never used).
* `CTriangView()` never initialises `m_ptLast` (`CPoint()` is a no-op @0x4034f0). The first right-click in a fresh window therefore creates an edge from a garbage location.
* The start node is **not** added to `m_nodes` either. If the previous point came from shortest-path mode (`m_ptLast` = a snapped node) or was never placed, the constrained edge endpoint is not a node of the point set. Constrained triangulation will then see an edge whose endpoint isn't a vertex.
* Fix: init `m_ptLast` (and the pointers) in the ctor. Use the nearest node, or require a previous point; make sure both endpoints are in `m_nodes`.

**D4 — Mouse capture can stay on and objects leak when the mode changes mid-drag (F10/F11 accelerators). Confidence: medium.**
* `OnRButtonUp @0x402d73`: if the mode is 0 the branch is skipped and `ReleaseCapture()` is never called. `m_pNewLink`/`m_pStartNode` leak.
* Every `return` after a failed `CreatePen` also skips `ReleaseCapture`.
* Pressing the left button while the right is held overwrites `m_pNewNode`; the right-up then fails the `GetCapture()` test and the constrained link is lost.
* Fix: always `ReleaseCapture()` in button-up when `GetCapture()==this`; ignore mode toggles while captured.

**D5 — Heap CNodes leak on every click. Confidence: high.**
`doc->NewNode()` (`new CNode`, @0x409c13) is called on every left press (`@0x402275`), right press (`@0x4025e7`, `@0x402614`) and in both modes. Only a copy is stored (`CNode(*m_pNewNode)` → `m_nodes.Add`), and nothing deletes the original. `NewNode` also calls `SetModifiedFlag()`, so a shortest-path query alone marks the document dirty ("Save changes?" on close).
Fix: use a stack CNode, or have the array own the pointer.

**D6 — GDI pen leak and no real erasing during the rubber band. Confidence: medium.**
* `OnMouseMove @0x4031b8` and `OnLButtonDown @0x402409` leave a local `CPen` selected in the DC when it goes out of scope. Locals are destroyed before the `CClientDC`, so `DeleteObject` fails and the pen handle leaks, once per snap change. Win95's 64 KB GDI heap makes this visible over a long session.
* The "erase" draws use solid olive/red pens (no `SetROP2(R2_NOTXORPEN)`), so dragging leaves **olive trails** from the start node to every node passed over. They vanish only when `ShowDistances` calls `UpdateAllViews(NULL)`, and stay if the query fails (D1).
* Fix: restore the old pen before scope exit; use `R2_NOTXORPEN` for the rubber band.

**D7 — Stale triangulation and stale views. Confidence: high (behavioural).**
* New points are not connected; the user must re-run Tools ▸ Triangulate Points. Shortest-path queries in between run on the **old** edge set. The new node has no edges, so its distance is infinite or undefined; how that shows depends on the doc fork's matrix init.
* `UpdateAllViews(this, …)` deliberately skips the sending view, which relies on its own incremental drawing (crosses only).
* Fix: re-run the last chosen method after each insertion, or mark the triangulation dirty and clear `m_links`.

**D8 — Triangulate dialog shows no selection. Confidence: high (minor).**
`CTriangulateDlg::DoDataExchange @0x403d34` has no `DDX_Radio`/`CheckRadioButton`. It opens with nothing checked, and OK without a click means method 0 ("None").
Fix: give the first radio button WS_GROUP and use `DDX_Radio`. That also requires reordering the IDs/enum, since the values are not in tab order.

**D9 — Coincident points are accepted. Confidence: medium (the doc fork should confirm whether `Add` rejects them).**
`OnLButtonUp` adds the raw click with no duplicate or near-duplicate test. Two clicks on one pixel give identical nodes, which breaks the orientation and in-circle predicates, and `IndexOf`/`CPoint==` lookups return the first match only.

## Speculative / notes
* The view's `+0x70/+0x74/+0x78` pointers are uninitialised until first use. They're harmless, because every button-up checks `GetCapture()==this` first.
* `OnDraw` constructs an unused local `CNodeArray` and two unused `CNode`s, which look like leftovers.
