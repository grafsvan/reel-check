#!/usr/bin/env node
// reel-check: get a reel ready for checking, and look up what it names. Needs Node 22+, yt-dlp, ffmpeg; faster-whisper for speech.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const fail = (m) => { console.error('ERROR: ' + m); process.exit(1); };
const args = { _: [] };
for (let i = 2, a = process.argv; i < a.length; i++) {
  if (!a[i].startsWith('--')) args._.push(a[i]);
  else if (a[i + 1] === undefined || a[i + 1].startsWith('--')) args[a[i].slice(2)] = true;
  else args[a[i].slice(2)] = a[++i];
}
const run = (cmd, a, o = {}) => spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, PYTHONUTF8: '1' }, ...o });
const python = () => [process.env.PYTHON, 'python3', 'python'].filter(Boolean).find((p) => { const r = run(p, ['-c', 'print(7)']); return r.stdout?.trim() === '7'; });

function fetchReel(src, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const video = path.join(dir, 'video.mp4'); let info = {};
  if (/^https?:/.test(src)) {
    const py = python(), direct = !run('yt-dlp', ['--version']).error;
    if (!direct && !py) fail('yt-dlp is not installed: pip install yt-dlp');
    const [cmd, pre] = direct ? ['yt-dlp', []] : [py, ['-m', 'yt_dlp']];
    const r = run(cmd, [...pre, '--no-playlist', '--no-progress', '--force-overwrites', '--write-info-json', '--max-filesize', '300M', '-f', 'b[height<=1280]/bv*[height<=1280]+ba/b', '--merge-output-format', 'mp4', '-o', path.join(dir, 'video.%(ext)s'), '--', src]);
    const j = path.join(dir, 'video.info.json');
    if (fs.existsSync(j)) info = JSON.parse(fs.readFileSync(j, 'utf8'));
    if (!fs.existsSync(video)) { const other = fs.readdirSync(dir).find((f) => /^video\.(webm|mkv|mov)$/.test(f)); if (!other) fail(`the video could not be read. ${(r.stderr || '').trim().split('\n').slice(-2).join(' ')}\nOpen it in the browser and work from the caption, and say so in the answer.`); fs.renameSync(path.join(dir, other), video); }
  } else { if (!fs.existsSync(src)) fail('not found: ' + src); fs.copyFileSync(src, video); }
  const p = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', video]); if (p.error || p.status) fail('ffmpeg/ffprobe is missing or the file is not a video');
  const pj = JSON.parse(p.stdout), length = Number(pj.format.duration), sound = pj.streams.some((s) => s.codec_type === 'audio');
  // frames: about one every 2 seconds, at most 63, in sheets of 21
  const step = Math.max(2, length / 63), sheets = path.join(dir, 'frames-%d.jpg');
  for (const f of fs.readdirSync(dir)) if (/^frames-\d+\.jpg$/.test(f)) fs.rmSync(path.join(dir, f));
  run('ffmpeg', ['-v', 'error', '-y', '-i', video, '-vf', `fps=1/${step},scale=300:-2,tile=7x3`, '-q:v', '4', sheets]);
  let said = '', lang = '';
  if (sound) {
    const wav = path.join(dir, 'sound.wav'), py = python();
    run('ffmpeg', ['-v', 'error', '-y', '-i', video, '-ac', '1', '-ar', '16000', wav]);
    const r = py ? run(py, [path.join(here, 'listen.py'), wav, args.model ?? 'base', args.lang ?? 'auto']) : { status: 1, stderr: 'python was not found' };
    if (r.status === 0) { const j = JSON.parse(r.stdout); lang = j.lang; let line = ''; for (const w of j.words) { if (!line) line = `[${Math.round(w.start)}s]`; line += ' ' + w.text; if (/[.!?…]$/.test(w.text)) { said += line + '\n'; line = ''; } } if (line) said += line + '\n'; }
    else said = 'NOT HEARD: ' + (r.stderr || '').trim().split('\n').at(-1) + '\n';
    fs.rmSync(wav, { force: true });
  }
  const out = [`source: ${info.webpage_url ?? src}`, info.uploader && `by: ${info.uploader}`, info.upload_date && `date: ${info.upload_date.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3')}`, `length: ${Math.round(length)} s`, info.description && `caption: ${info.description.trim()}`, `\nspeech${lang ? ' (' + lang + ', heard by a program: names are often wrong)' : ''}:\n${said || 'no sound\n'}`].filter(Boolean).join('\n');
  fs.writeFileSync(path.join(dir, 'reel.txt'), out + '\n');
  console.log(out + `\nframes, one every ${step.toFixed(1)} s, left to right: ${fs.readdirSync(dir).filter((f) => /^frames-\d+\.jpg$/.test(f)).map((f) => path.join(dir, f)).join(', ')}`);
}

const api = async (p) => {
  const r = await fetch('https://api.github.com/' + p, { headers: { 'user-agent': 'reel-check', accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(20000) });
  if (r.status === 403 || r.status === 429) fail('GitHub allows 60 questions an hour without signing in: try later, or use gh api');
  return r.ok ? r.json() : null;
};
const days = (d) => Math.round((Date.now() - new Date(d)) / 864e5);
const line = (j) => `${j.full_name} | ${j.stargazers_count} stars | licence: ${j.license?.spdx_id ?? 'NONE (no right to reuse)'} | last push ${j.pushed_at.slice(0, 10)} (${days(j.pushed_at)} days ago) | born ${j.created_at.slice(0, 10)}${j.archived ? ' | ARCHIVED' : ''}${j.fork ? ' | FORK of another repo' : ''}\n  ${j.description ?? ''}`;

// what is already installed: names and descriptions of skills
function have(words) {
  const roots = [path.join(os.homedir(), '.claude/skills')]; for (let d = process.cwd(); ; d = path.dirname(d)) { roots.push(path.join(d, '.claude/skills')); if (d === path.dirname(d)) break; }
  const hits = [], seen = new Set();
  for (const root of new Set(roots)) for (const n of fs.existsSync(root) ? fs.readdirSync(root) : []) {
    const f = path.join(root, n, 'SKILL.md'); if (!fs.existsSync(f) || seen.has(n)) continue; seen.add(n);
    const head = fs.readFileSync(f, 'utf8').split(/^---\s*$/m)[1] ?? '', d = (head.match(/description:\s*(?:[>|]-?\s*)?([\s\S]*?)(?=\n\w[\w-]*:|$)/)?.[1] ?? '').replace(/\s+/g, ' ').replace(/^["']|["']$/g, '').trim();
    const score = words.filter((w) => (n + ' ' + d).toLowerCase().includes(w.toLowerCase())).length;
    if (score) hits.push([score, n, d]);
  }
  hits.sort((a, b) => b[0] - a[0]); console.log(`${seen.size} skills looked at, ${hits.length} match`);
  for (const [s, n, d] of hits.slice(0, 12)) console.log(`${s}/${words.length} ${n}: ${d.slice(0, 160)}`);
}

const [cmd, ...rest] = args._;
if (cmd === 'fetch' && rest[0]) fetchReel(rest[0], args.out ?? path.join(os.tmpdir(), 'reel-check', String(Date.now())));
else if (cmd === 'repo' && rest.length) for (const r of rest) { const n = r.replace(/^https?:\/\/github\.com\//, '').split('/').slice(0, 2).join('/'), j = await api('repos/' + n); console.log(j ? line(j) : `${n} | NOT FOUND`); }
else if (cmd === 'find' && rest.length) { const j = await api(`search/repositories?q=${encodeURIComponent(rest.join(' '))}&per_page=6`); console.log(j?.items?.length ? j.items.map(line).join('\n') : 'nothing found'); }
else if (cmd === 'have' && rest.length) have(rest);
else console.log(`reel-check
  fetch URL|FILE [--out DIR] [--lang ru] [--model base]   caption, speech and frames of a reel
  repo owner/name ...                                     stars, licence, last push
  find WORDS                                              search GitHub for a name heard in the reel
  have WORDS                                              which installed skills already do this`);
