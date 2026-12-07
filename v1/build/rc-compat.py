"""Make Triang.rc readable by llvm-rc on macOS/Linux (writes a copy; Triang.rc is unchanged).
- Windows paths "res\\x" -> "res/x".
- MFC's TOOLBAR statement -> the same bytes as a type-241 (RT_TOOLBAR) resource:
  WORD version 1, width, height, count, then one WORD per item (0 = separator).
"""
import re, sys
src, dst = sys.argv[1], sys.argv[2]
t = open(src, encoding='cp1252').read()
t = re.sub(r'"res\\{1,2}', '"res/', t)
def toolbar(m):
    name, w, h, body = m.group(1), m.group(2), m.group(3), m.group(4)
    items = []
    for line in body.splitlines():
        line = line.strip()
        if line.startswith('BUTTON'): items.append(line.split()[1])
        elif line.startswith('SEPARATOR'): items.append('0')
    words = ['1', w, h, str(len(items))] + items
    return f'{name} 241 DISCARDABLE\nBEGIN\n    ' + ', '.join(words) + '\nEND\n'
t = re.sub(r'^(\w+)\s+TOOLBAR\s+(?:DISCARDABLE\s+)?(\d+),\s*(\d+)\s*\r?\nBEGIN\r?\n(.*?)^END\r?\n', toolbar, t, flags=re.M | re.S)
open(dst, 'w', encoding='cp1252', newline='').write(t)
