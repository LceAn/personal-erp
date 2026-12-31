// Run from the repository root, after staging new files.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
// Git paths and Markdown links use forward slashes on every host.
const { dirname, normalize, join } = posix;
import assert from 'node:assert/strict';
import { PRODUCT } from '../Web/product-config.js';
import { CHANGELOG, ROADMAP } from '../Web/changelog.js';
import { WIKI } from '../Web/wiki-content.js';
import { labels } from '../Web/english.js';
import { tableTemplate } from '../Web/statement-template.js';
import { parseStatementCSV } from '../Web/model.js';

const read = file => readFileSync(file, 'utf8');
const files = new Set(execFileSync('git', ['ls-files', '-z'], {encoding:'utf8'}).split('\0').filter(Boolean));
const release = read('VERSION').trim();
assert.equal(PRODUCT.version, release);
assert.equal(CHANGELOG[0].version, release);
assert.equal(PRODUCT.repo, 'https://github.com/LceAn/personal-erp');
assert.equal(PRODUCT.releases, PRODUCT.repo + '/releases');
assert.equal(PRODUCT.publicRepo, PRODUCT.repo);
assert.equal(CHANGELOG[0].date, PRODUCT.releasedAt);
assert.equal(CHANGELOG[0].items.length, CHANGELOG[0].en.items.length);
assert(ROADMAP.every(item => item.title && item.note && item.en && item.noteEn));
for (const [key, value] of Object.entries(labels)) {
  // Product release history belongs in the changelog, separate from reusable UI copy.
  assert.doesNotMatch(key + '\n' + value, /(?:^|\s)v\d+\.\d+\.\d+\b|(?:\/Users\/|\/home\/|\/volume\d+\/)|github\.com\/[^/\s]+\/[^/\s]+/i);
}
for (const file of files) {
  assert.doesNotMatch(file, /^(data|backups|wiki|integrations|desktop|mobile|ios|android|miniprogram|PersonalERP[^/]*)\/|(^|\/)\.env($|\.)|\.(sqlite[^/]*|pem|key|db|log|tar\.gz)$/i);
}
assert(!/CLIENT_SECRET\s*=.*['"][A-Za-z0-9_-]{16,}/.test(read('server/epic.js')), 'Do not embed client credentials');
assert(files.has('Web/data/atlas/index.json'), 'Missing map data');
const guides = ['docs/SELF-HOSTING.md', 'docs/SELF-HOSTING.en.md'];
for (const file of ['README.md', 'README.zh-CN.md', 'llms.txt', ...guides]) {
  assert(read(file).includes('ghcr.io/lcean/personal-erp:' + release), 'Update the image tag in ' + file);
}
const snippets = file => [...read(file).matchAll(/^```(\w+)\r?\n([\s\S]*?)^```/gm)]
  .map(([, language, code]) => ({language, code:code.replaceAll('\r\n','\n').trim()}));
const examples = snippets(guides[0]);
assert.deepEqual(snippets(guides[1]), examples, 'Deployment examples differ between languages');
const backup = examples.find(({code}) => code.startsWith("bash <<'BACKUP'"));
const script = read('scripts/backup-docker.sh').replace(/^#!.*\n/, '').replaceAll('\r\n','\n').trim();
assert.equal(backup?.code, "bash <<'BACKUP'\n" + script + '\nBACKUP');
const run = examples.find(({code}) => code.startsWith('docker run -d'));
assert(run && run.code.includes('127.0.0.1:4173:4173') && run.code.includes('erp-data:/app/data'));
for (const file of ['README.md','README.zh-CN.md']) {
  assert(snippets(file).some(({code}) => code === run.code), 'Align the Docker example in ' + file);
}
for (const line of ['--branch v' + release, 'ERP_VERSION=' + release, '"version":"' + release + '"']) {
  assert(read(guides[0]).includes(line), 'Update deployment version ' + line);
}
const csv = snippets('docs/statement-import-rules.md').find(({language}) => language === 'csv');
assert(csv?.code.startsWith(tableTemplate('en').trim() + '\n'), 'Check the English CSV headings');
const imported = parseStatementCSV(csv.code);
assert.deepEqual(imported.errors, []);
assert.deepEqual(imported.rows.map(row => [row.direction, row.amount]), [['支出',28],['收入',120]]);
for (const group of WIKI.groups) {
  assert(group.en);
  for (const page of group.pages) assert(page.en?.title && page.en?.html, 'Translate help page ' + page.id);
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
  const manual = file === 'Web/wiki-content.js';
  if (!file.endsWith('.md') && file !== 'llms.txt' && !manual) continue;
  const body = read(file);
  const links = manual ? [...body.matchAll(/guide\('([^']+)'/g)].map(([,link]) => base + 'docs/' + link)
    : [...body.matchAll(/(?:\]\(|(?:srcset|src)=")([^")\s]+)/g)].map(([,link]) => link);
  for (const link of links) {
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
