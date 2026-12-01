const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, 'export.html'));
  const { ok, out } = await p.evaluate(() => window.run());
  console.log('fonts loaded:', ok.join(' '));
  const dir = path.join(__dirname, '..', 'public', 'stickers'); fs.mkdirSync(dir, { recursive: true });
  for (const k in out) fs.writeFileSync(path.join(dir, k + '.png'), Buffer.from(out[k].split(',')[1], 'base64'));
  await b.close(); })();
