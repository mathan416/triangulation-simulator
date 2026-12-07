"""Copy MFC's resource scripts for llvm-rc: UTF-16 -> cp1252, Windows paths -> forward slashes."""
import re, sys
src, dst = sys.argv[1], sys.argv[2]
b = open(src, 'rb').read()
t = b.decode('utf-16') if b[:2] in (b'\xff\xfe', b'\xfe\xff') else b.decode('cp1252')
t = t.lstrip('﻿')
t = re.sub(r'"([^"\n]*\\[^"\n]*\.(?:cur|bmp|ico|rc|h))"', lambda m: '"' + re.sub(r'\\+', '/', m.group(1)) + '"', t, flags=re.I)
open(dst, 'w', encoding='cp1252', errors='replace', newline='').write(t)
