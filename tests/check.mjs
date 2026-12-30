// Offline check with a made video. Needs ffmpeg. Run: node tests/check.mjs
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '../scripts/reel.mjs'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-'));
const run = (a, o = {}) => { const r = spawnSync(process.execPath, [R, ...a], { encoding: 'utf8', ...o }); return { code: r.status, o: r.stdout + r.stderr }; };
const v = path.join(dir, 'a b.mp4'), long = path.join(dir, 'long.mp4');
for (const [f, s] of [[v, 6], [long, 200]]) assert.equal(spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc=s=180x320:r=5:d=${s}`, '-pix_fmt', 'yuv420p', f]).status, 0);
let r = run(['fetch', v, '--out', path.join(dir, 'x')]); assert.equal(r.code, 0, r.o); assert.match(r.o, /length: 6 s/); assert.match(r.o, /no sound/); assert.ok(fs.existsSync(path.join(dir, 'x/frames-1.jpg')));
r = run(['fetch', long, '--out', path.join(dir, 'y')]); assert.ok(fs.existsSync(path.join(dir, 'y/frames-3.jpg')) && !fs.existsSync(path.join(dir, 'y/frames-5.jpg')), r.o);
assert.equal(run(['fetch', path.join(dir, 'none.mp4')]).code, 1);
const s = path.join(dir, 'p/.claude/skills/price-thing'); fs.mkdirSync(s, { recursive: true }); fs.writeFileSync(path.join(s, 'SKILL.md'), '---\nname: price-thing\ndescription: >-\n  Compares zebraprices\n  every day.\nlicense: MIT\n---\nbody qqword');
r = run(['have', 'zebraprices'], { cwd: path.join(dir, 'p') }); assert.match(r.o, /1\/1 price-thing: Compares zebraprices every day\./); assert.match(run(['have', 'qqword'], { cwd: path.join(dir, 'p') }).o, / 0 match/);
fs.rmSync(dir, { recursive: true, force: true }); console.log('all checks passed');
