import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCT } from '../assets/product.js';
import { INSTALLER_PATH } from '../assets/portal-config.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = ['index.html', 'download.html', 'license.html', 'guide.html', 'training.html', 'changelog.html', 'account.html', 'admin.html'];
const pages = new Map(await Promise.all(files.map(async name => [name, await fs.readFile(path.join(root, name), 'utf8')])));
const ids = html => [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);

test('public and portal links, local resources, and fragment targets exist', async () => {
  for (const [name, html] of pages) {
    const identifiers = ids(html);
    assert.equal(new Set(identifiers).size, identifiers.length, `${name}: duplicate id`);
    for (const [, raw] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      if (/^(?:https?:|mailto:|data:)/.test(raw)) continue;
      const link = new URL(raw.replaceAll('&amp;', '&'), `https://example.test/${name}`);
      const target = decodeURIComponent(link.pathname.slice(1)) || 'index.html';
      await fs.access(path.join(root, target));
      if (link.hash && target.endsWith('.html')) {
        assert.ok(ids(pages.get(target)).includes(link.hash.slice(1)), `${name}: broken ${raw}`);
      }
    }
  }
});

test('site download links and portal storage use the same configured path', () => {
  assert.equal(INSTALLER_PATH, PRODUCT.installerPath);
  assert.equal(new URL(PRODUCT.installerPage, 'https://example.test/').searchParams.get('download'), 'latest');
  assert.match(pages.get('download.html'), /data-installer-link/);
  for (const [name, html] of pages) {
    assert.doesNotMatch(html, /releases\/download\/v0\.1\.0|Zenith LineWorks 0\.1\.0/, name);
  }
});

test('account progress destinations are real elements and mobile tables retain labels', () => {
  const account = pages.get('account.html');
  const identifiers = ids(account);
  for (const target of ['profile-panel', 'request-form', 'request-history', 'profile-primary', 'installer-section']) {
    assert.ok(identifiers.includes(target), target);
  }
  assert.equal((account.match(/mobile-records/g) || []).length, 3);
  assert.match(account, /scope="col">Үйлдэл/);
});

test('illustration is labelled and all public pages disclose the online check', () => {
  assert.match(pages.get('index.html'), /бодит тооцооны үр дүн биш/);
  for (const file of ['index.html', 'download.html', 'license.html']) {
    assert.match(pages.get(file), /TPM 2\.0/, file);
    assert.match(pages.get(file), /7 хоног/, file);
    assert.doesNotMatch(pages.get(file), /интернэт шаардахгүй/i, file);
  }
});

test('account script selectors still resolve after the layout change', async () => {
  const js = await fs.readFile(path.join(root, 'assets/account.js'), 'utf8');
  const identifiers = ids(pages.get('account.html'));
  for (const [, id] of js.matchAll(/\$\(['"]#([\w-]+)['"]\)/g)) {
    assert.ok(identifiers.includes(id), `missing #${id}`);
  }
});
