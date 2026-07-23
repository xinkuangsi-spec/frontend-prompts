// Regenerates data/*.json from the source prompt vault.
// Source: D:\前端提示词\areas\前端\prompts\<category>\README.md (table) + <category>\<slug>\prompt.md
const fs = require('fs');
const path = require('path');

const SRC = 'D:\\前端提示词\\areas\\前端\\prompts';
const OUT = path.join(__dirname, '..', 'data');

const CATEGORIES = [
  { id: '3d-games', label: '3D & Games' },
  { id: 'animations-loaders', label: 'Animations & Loaders' },
  { id: 'components-ui', label: 'UI Components' },
  { id: 'hero-sections', label: 'Hero Sections' },
  { id: 'landing-pages', label: 'Landing Pages' },
  { id: 'portfolios', label: 'Portfolios' },
  { id: 'shaders', label: 'Shaders' },
  { id: 'templates', label: 'Templates' },
  { id: 'ui-design', label: 'UI Design Systems' },
];

const rowRe = /^\|\s*\[([^\]]+)\]\(([^)]+)\)\s*\|\s*(.+?)\s*\|\s*([^|]+?)\s*\|\s*$/;

function parseCategory(cat) {
  const dir = path.join(SRC, cat.id);
  const readme = fs.readFileSync(path.join(dir, 'README.md'), 'utf8');
  const items = [];
  for (const line of readme.split('\n')) {
    const m = rowRe.exec(line.trim());
    if (!m) continue;
    const [, title, link, description, stack] = m;
    const rel = link.replace(/^\.\//, '').replace(/\/$/, '');
    const promptPath = path.join(dir, rel, 'prompt.md');
    let prompt = null;
    if (fs.existsSync(promptPath)) {
      prompt = fs.readFileSync(promptPath, 'utf8');
    }
    items.push({ slug: rel, title, description, stack, prompt });
  }
  return items;
}

if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

const index = [];
for (const cat of CATEGORIES) {
  const items = parseCategory(cat);
  const withPrompt = items.filter((i) => i.prompt).length;
  fs.writeFileSync(
    path.join(OUT, `${cat.id}.json`),
    JSON.stringify(items, null, 0),
    'utf8'
  );
  index.push({ id: cat.id, label: cat.label, count: items.length, withPrompt });
  console.log(`${cat.id}: ${items.length} items, ${withPrompt} with prompt.md`);
}
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 2), 'utf8');
console.log('done ->', OUT);
