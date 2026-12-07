import { readFileSync } from 'node:fs';
import { readV1Document } from '../../../v3/src/io/v1-format.ts';
import { triangulate1998 } from '../../../v3/src/triangulation/legacy1998.ts';
const [file, method, exeRatio] = process.argv.slice(2);
const doc = readV1Document(new Uint8Array(readFileSync(file)));
const pts = JSON.parse(readFileSync(file + '.json', 'utf8'));
const port = triangulate1998(pts, [], method as any, 1000);
// The dialog shows a float through DDX_Text: 6 significant digits.
const portRatio = String(Number(Math.fround(port.reportedRatio!).toPrecision(6)));
const key = ([a, b]: number[]) => { const p = doc.points[a]!, q = doc.points[b]!; const s = [`${p.x},${p.y}`, `${q.x},${q.y}`].sort(); return s.join('|'); };
const exeSet = new Set(doc.edges.map(key));
const portSet = new Set(port.edges.map(([a, b]) => [`${pts[a].x},${pts[a].y}`, `${pts[b].x},${pts[b].y}`].sort().join('|')));
const onlyExe = [...exeSet].filter((e) => !portSet.has(e)), onlyPort = [...portSet].filter((e) => !exeSet.has(e));
const same = !onlyExe.length && !onlyPort.length && portRatio === exeRatio;
console.log(`${same ? 'ok  ' : 'FAIL'} ${method.padEnd(8)} ${String(pts.length).padStart(3)} points: ${exeSet.size} edges, ratio ${exeRatio}` +
  (same ? ' (port agrees)' : ` | port: ${portSet.size} edges, ratio ${portRatio}, ${onlyExe.length} edges only in exe, ${onlyPort.length} only in port`));
if (!same) process.exitCode = 1;
