# Build one self-contained HTML (for itch.io or sharing a single file) from index.html + src/*.js.
# Usage: python3 scripts/bundle.py out.html
# Each module runs in its own scope; imports read from a registry.
import re, sys, os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
src = root + 'src/'
def deps(name):
    s = open(src + name).read()
    return re.findall(r"from '\./([\w]+)\.js'", s)
order, seen = [], set()
def visit(n):
    if n in seen: return
    seen.add(n)
    for d in deps(n + '.js'): visit(d)
    order.append(n)
visit('main')
out = ['const __m = {};']
for n in order:
    s = open(src + n + '.js').read()
    def imp(m):
        names = m.group(1).replace(' as ', ': ')
        return 'const {%s} = __m[%r];' % (names, m.group(2))
    s = re.sub(r"import\s*\{([^}]*)\}\s*from\s*'\./([\w]+)\.js';", imp, s)
    exported = re.findall(r'^export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)', s, flags=re.M)
    s = re.sub(r'^export\s+', '', s, flags=re.M)
    out.append('__m[%r] = (() => {\n%s\nreturn { %s };\n})();' % (n, s, ', '.join(exported)))
js = '\n'.join(out)
html = open(root + 'index.html').read().replace('<script type="module" src="src/main.js"></script>', '<script>\n' + js + '\n</script>')
open(sys.argv[1], 'w').write(html)
print('modules:', ' '.join(order))
