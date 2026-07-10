import fs from 'fs';
import path from 'path';

const root = process.cwd();
function walk(d, a = []) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory() && f.name !== 'node_modules' && f.name !== 'dist') walk(p, a);
    else if (/\.(tsx?|jsx?)$/.test(f.name)) a.push(p);
  }
  return a;
}

const missing = new Set();
for (const file of walk(path.join(root, 'src'))) {
  const txt = fs.readFileSync(file, 'utf8');
  for (const m of txt.matchAll(/from ['"]@\/([^'"]+)['"]/g)) {
    const rel = m[1];
    const bases = [
      path.join(root, 'src', rel + '.ts'),
      path.join(root, 'src', rel + '.tsx'),
      path.join(root, 'src', rel, 'index.ts'),
    ];
    if (!bases.some(fs.existsSync)) missing.add('@/' + rel);
  }
}
console.log([...missing].sort().join('\n'));
