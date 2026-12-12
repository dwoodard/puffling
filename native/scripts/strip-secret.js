// Runs after every `npx cap copy` / `npx cap sync` (see "capacitor:copy:after" in package.json).
// Removes secret pets (group "secret", owner-pass only) from the copies of the game inside the iOS and
// Android projects, so their art never ships in the App Store or Google Play apps. The website keeps them.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const targets = [
  path.join(root, 'ios', 'App', 'App', 'public'),
  path.join(root, 'android', 'app', 'src', 'main', 'assets', 'public'),
];

for (const dir of targets) {
  const jsonPath = path.join(dir, 'pets', 'pets.json');
  if (!fs.existsSync(jsonPath)) continue;
  const atlas = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const removed = [];
  for (const [key, sp] of Object.entries(atlas.species)) {
    if (sp.group !== 'secret') continue;
    for (const coat of Object.values(sp.coats)) {
      const file = path.join(dir, 'pets', coat.file);
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
    delete atlas.species[key];
    removed.push(sp.name);
  }
  fs.writeFileSync(jsonPath, JSON.stringify(atlas, null, 1) + '\n');
  // the offline list in sw.js isn't used inside the apps, but keep it honest anyway
  const sw = path.join(dir, 'sw.js');
  if (fs.existsSync(sw) && removed.length) {
    const left = new Set(Object.values(atlas.species).flatMap((s) => Object.values(s.coats).map((c) => c.file)));
    const out = fs.readFileSync(sw, 'utf8').replace(/\n  '\.\/pets\/([^']+\.png)',/g, (m, f) => (left.has(f) ? m : ''));
    fs.writeFileSync(sw, out);
  }
  console.log(`[puffling] ${path.relative(root, dir)}: removed secret pets ${removed.length ? removed.join(', ') : '(none)'}`);
}
