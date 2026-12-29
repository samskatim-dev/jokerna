#!/usr/bin/env node
// Offline verification of the pinned 3D stack against npm registry metadata.
// No network, no dependencies: reads candidates.json + package.json in this folder,
// checks every peerDependencies range against the pin, writes lock-snapshot.json
// (name@version -> resolved tarball + integrity) and prints a PASS/FAIL report.
//
// Run: node docs/rnd-toolkit/verify-compat.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
const data = JSON.parse(readFileSync(join(here, 'candidates.json'), 'utf8'));

const pins = { ...pkg.dependencies, ...pkg.devDependencies };

function parse(v) {
  const [core] = String(v).replace(/^v/, '').split('-');
  const [major, minor, patch] = core.split('.').map((n) => (n === undefined || n === 'x' || n === '*' ? null : Number(n)));
  return { major, minor, patch };
}
function cmp(a, b) {
  for (const k of ['major', 'minor', 'patch']) {
    if (a[k] === null || b[k] === null) continue;
    if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
  }
  return 0;
}
function cmpOp(ver, op, target) {
  const t = parse(target);
  const v = parse(ver);
  // wildcard target (e.g. 0.x.x): compare only the fixed parts
  const fixed = ['major', 'minor', 'patch'].filter((k) => t[k] !== null);
  const eq = fixed.every((k) => v[k] === t[k]);
  let c = 0;
  for (const k of fixed) {
    if (v[k] !== t[k]) { c = v[k] < t[k] ? -1 : 1; break; }
  }
  switch (op) {
    case '>=': return c >= 0;
    case '>': return c > 0;
    case '<=': return c <= 0;
    case '<': return c < 0;
    case '=': return eq;
    default: return eq;
  }
}
function satisfies(ver, range) {
  return range.split('||').some((alt) => {
    const normalized = alt.replace(/(>=|<=|>|<|=)\s+/g, '$1');
    const tokens = normalized.trim().split(/\s+/).filter(Boolean);
    return tokens.every((tok) => {
      if (tok === '*' || tok === 'x') return true;
      if (tok.startsWith('^')) {
        const t = parse(tok.slice(1));
        const v = parse(ver);
        // caret: same major (or minor for 0.x) and >= target
        if (v.major !== t.major) return false;
        if (t.major === 0 && v.minor !== t.minor) return false;
        return cmp(v, t) >= 0;
      }
      if (tok.startsWith('~')) {
        const t = parse(tok.slice(1));
        const v = parse(ver);
        if (v.major !== t.major || v.minor !== t.minor) return false;
        return cmp(v, t) >= 0;
      }
      const m = tok.match(/^(>=|<=|>|<|=)?\s*(.+)$/);
      return cmpOp(ver, m[1] || '=', m[2]);
    });
  });
}

const lines = [];
let fail = 0;
lines.push(`RND-TOOLKIT offline compat check — ${data.fetched_at}`);
lines.push(`node ${process.version}, pins: ${Object.keys(pins).length} packages`);
lines.push('');

for (const [name, pin] of Object.entries(pins)) {
  const meta = data.packages.find((p) => p.name === name && p.version === pin);
  if (!meta) { lines.push(`FAIL ${name}@${pin} — not present in candidates.json (no registry metadata captured)`); fail++; continue; }
  const peers = meta.peerDependencies || {};
  if (Object.keys(peers).length === 0) {
    lines.push(`PASS ${name}@${pin} — no peer deps (license ${meta.license})`);
    continue;
  }
  for (const [peer, range] of Object.entries(peers)) {
    const target = pins[peer] || (data.pins && data.pins[peer]);
    if (!target) { lines.push(`WARN ${name}@${pin} peer ${peer}@${range} — peer not pinned here`); continue; }
    const ok = satisfies(target, range);
    lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}@${pin} peer ${peer}@${range} — pinned ${target} ${ok ? 'satisfies' : 'DOES NOT satisfy'}`);
    if (!ok) fail++;
  }
}

lines.push('');
lines.push('Rejected / alternative candidates vs the pins:');
for (const meta of data.packages) {
  if (pins[meta.name] === meta.version) continue;
  const peers = meta.peerDependencies || {};
  const detail = Object.entries(peers).map(([p, r]) => {
    const target = pins[p];
    if (!target) return `${p}@${r} (not pinned)`;
    return `${p}@${r} vs ${target}: ${satisfies(target, r) ? 'ok' : 'CONFLICT'}`;
  }).join('; ');
  lines.push(`- ${meta.name}@${meta.version} — ${detail || 'no peers'} | ${meta.note}`);
}

const lock = { lockfileVersion: 3, name: pkg.name, version: pkg.version, packages: {} };
for (const [name, pin] of Object.entries(pins)) {
  const meta = data.packages.find((p) => p.name === name && p.version === pin);
  if (meta) {
    lock.packages[`node_modules/${name}`] = {
      version: meta.version,
      resolved: meta.tarball,
      integrity: meta.integrity,
      license: meta.license,
    };
  }
}
writeFileSync(join(here, 'lock-snapshot.json'), JSON.stringify(lock, null, 2) + '\n');

lines.push('');
lines.push(`Result: ${fail === 0 ? 'ALL PASS' : fail + ' FAILURE(S)'}`);
const report = lines.join('\n') + '\n';
writeFileSync(join(here, 'compat-report.txt'), report);
console.log(report);
process.exit(fail === 0 ? 0 : 1);
