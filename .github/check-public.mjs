// Run from the repository root, after staging new files.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
// Git paths and Markdown links use forward slashes on every host.
const { dirname, normalize, join } = posix;
import assert from 'node:assert/strict';
import { PRODUCT } from '../Web/product-config.js';
import { CHANGELOG } from '../Web/changelog.js';
import { WIKI } from '../Web/wiki-content.js';

const read = file => readFileSync(file, 'utf8');
const files = new Set(execFileSync('git', ['ls-files', '-z'], {encoding:'utf8'}).split('\0').filter(Boolean));
const release = read('VERSION').trim();
assert.equal(PRODUCT.version, release);
assert.equal(CHANGELOG[0].version, release);
assert.equal(PRODUCT.repo, 'https://github.com/LceAn/personal-erp');
assert.equal(PRODUCT.releases, PRODUCT.repo + '/releases');
for (const file of files) {
  assert.doesNotMatch(file, /^(data|backups|wiki|integrations|desktop|miniprogram|PersonalERP[^/]*)\/|(^|\/)\.env($|\.)|\.(sqlite[^/]*|pem|key|db|log|tar\.gz)$/i);
}
assert(!/CLIENT_SECRET\s*=.*['"][A-Za-z0-9_-]{16,}/.test(read('server/epic.js')), 'Do not embed client credentials');
assert(files.has('Web/data/atlas/index.json'), 'Missing map data');
for (const file of ['README.md', 'README.zh-CN.md', 'docs/SELF-HOSTING.md']) {
  assert(read(file).includes('ghcr.io/lcean/personal-erp:' + release), 'Update the image tag in ' + file);
}
const pages = WIKI.groups.flatMap(group => group.pages.map(page => page.id));
assert.equal(new Set(pages).size, pages.length);
for (const file of ['Web/about.js','Web/platform-info.js','Web/connectivity.js']) {
  for (const [, id] of read(file).matchAll(/(?:manualDefault='|manual&doc=)([\w-]+)/g)) {
    assert(pages.includes(id), file + ' points to missing help page ' + id);
  }
}
const base = PRODUCT.repo + '/blob/main/';
for (const file of files) {
  if (!file.endsWith('.md') && file !== 'llms.txt') continue;
  const body = read(file);
  for (const [, link] of body.matchAll(/(?:\]\(|(?:srcset|src)=")([^")\s]+)/g)) {
    const [path, fragment] = link.split('#');
    if (/^[a-z]+:/i.test(path) && !path.startsWith(base)) continue;
    const target = path.startsWith(base) ? path.slice(base.length) : path ? normalize(join(dirname(file),path)) : file;
    const exists = files.has(target) || [...files].some(f => f.startsWith(target.replace(/\/$/, '') + '/'));
    assert(exists, file + ' links to missing file ' + target);
    if (fragment && target.endsWith('.md')) {
      const anchors = [...read(target).matchAll(/^#+ (.*)$/gm)].map(([, title]) =>
        title.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu,'').replaceAll(' ', '-'));
      assert(anchors.includes(fragment) || read(target).includes('id="' + fragment + '"'), file + ' has a broken anchor ' + link);
    }
  }
}
console.log('Public version, documentation, help pages and tracked paths verified for ' + release);
