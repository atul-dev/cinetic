// Gathers the website into _site/. Everything it needs is copied in, so the page never loads anything from elsewhere.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), to = join(here, '_site');
for (let n = 1; n <= 5; n++) if (!existsSync(join(here, `site/sound/${n}.m4a`))) { console.error('The soundtrack is missing. Run: npm run sound'); process.exit(1); }
rmSync(to, { recursive: true, force: true }); cpSync(join(here, 'site'), to, { recursive: true }); cpSync(join(here, 'fonts'), join(to, 'fonts'), { recursive: true }); cpSync(join(here, 'CREDITS.md'), join(to, 'CREDITS.md')); mkdirSync(join(to, 'vendor'));
cpSync(join(here, 'node_modules/mediabunny/dist/bundles/mediabunny.min.mjs'), join(to, 'vendor/mediabunny.mjs')); cpSync(join(here, 'node_modules/mediabunny/LICENSE'), join(to, 'vendor/mediabunny-LICENSE.txt'));
writeFileSync(join(to, '.nojekyll'), ''); console.log('Website gathered in _site/');
