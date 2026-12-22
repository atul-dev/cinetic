// Makes the videos in list/videos.csv.   node make.mjs [--only name,name] [--preview] [--check] [--list file.csv]
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { ART, check, Film, FPS, LIMITS, readLogo, readPhoto, SHAPES } from './site/design.js';

const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, 'out'), CREDIT = "Music: 'Neon' by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au";
GlobalFonts.registerFromPath(join(HERE, 'fonts/Poppins-SemiBold.ttf'), 'VideoBold'); GlobalFonts.registerFromPath(join(HERE, 'fonts/Poppins-Medium.ttf'), 'VideoMedium');

/** Spreadsheet text to rows. Reads commas or semicolons, quotes, and both encodings Excel writes. */
export function parse(bytes) {
  let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('windows-1252').decode(bytes); }
  const head = text.slice(0, text.search(/\r|\n|$/)), sep = head.split(';').length > head.split(',').length ? ';' : ',', rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch; }
    else if (ch === '"' && !cell.trim()) { quoted = true; cell = ''; } else if (ch === sep) { rows.at(-1).push(cell); cell = ''; }
    else if (ch === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); } else if (ch !== '\r') cell += ch;
  }
  rows.at(-1).push(cell); const [names, ...rest] = rows, keys = names.map((k) => k.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  return rest.map((r, i) => ({ line: i + 2, ...Object.fromEntries(keys.map((k, j) => [k, (r[j] ?? '').trim()])) })).filter((r) => keys.some((k) => r[k]));
}

async function prepare(raw) {
  const problems = [], row = { ...raw, points: [] }, seed = [...raw.file].reduce((s, c) => s + c.charCodeAt(0), 0);
  if (!/^[\w-]{1,60}$/.test(raw.file)) problems.push('file should be a short name using only letters, numbers and dashes');
  row.shapes = !raw.shape ? ['vertical'] : raw.shape.toLowerCase() === 'all' ? Object.keys(SHAPES) : raw.shape.toLowerCase().split(/[\s,+/]+/);
  for (const s of row.shapes) if (!SHAPES[s]) problems.push(`shape "${s}" should be wide, vertical, square or all`);
  const files = {}, open = async (name, what) => {
    const at = join(HERE, 'list/pictures', basename(name)); if (basename(name) !== name || !existsSync(at)) { problems.push(`${what} "${name}" is not in list/pictures`); return null; }
    const bytes = readFileSync(at); try { const image = await loadImage(bytes); files[name] = createHash('sha256').update(bytes).digest('hex'); return image; } catch { problems.push(`${what} "${name}" could not be opened; use JPG, PNG or WebP`); return null; }
  };
  for (let i = 1; i <= LIMITS.points; i++) {
    const text = raw[`point_${i}`], pic = raw[`picture_${i}`]; if (!text) { if (pic) problems.push(`picture_${i} has no point_${i}`); continue; }
    if (row.points.length < i - 1) problems.push(`point_${i} comes after an empty point`);
    const name = (pic || ART[(seed + i * 3) % ART.length]).toLowerCase(); let picture = name;
    if (!ART.includes(name)) { const image = await open(pic, `picture_${i}`); picture = image && readPhoto(image, createCanvas); }
    row.points.push({ text, picture });
  }
  row.look = raw.look?.toLowerCase(); if (raw.logo) { const image = await open(raw.logo, 'logo'); row.logo = image && readLogo(image, createCanvas); if (image && !row.logo) problems.push('the logo is empty'); }
  problems.push(...check(row));
  if (!problems.length) for (const s of row.shapes) for (const k of new Film(row, s, createCanvas).tooLong) problems.push(`${k} does not fit the ${s} shape; use fewer or shorter words`);
  return { row, problems, files };
}

const ffmpeg = (args, stdin) => { const p = spawn('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { stdio: [stdin ? 'pipe' : 'ignore', 'inherit', 'inherit'] }); return { p, done: new Promise((ok, no) => { p.on('error', no); p.on('close', (c) => c ? no(new Error(`ffmpeg stopped with code ${c}`)) : ok()); }) }; };
async function movie(row, shape, to) {
  const film = new Film(row, shape, createCanvas), canvas = createCanvas(film.W, film.H), c = canvas.getContext('2d'), tmp = to.replace(/\.mp4$/, '.part.mp4');
  const tags = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];
  const { p, done } = ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${film.W}x${film.H}`, '-r', String(FPS), '-i', 'pipe:0', '-i', join(HERE, `site/sound/${row.points.length}.m4a`), '-map', '0:v', '-map', '1:a', '-c:a', 'copy',
    '-vf', 'scale=in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1', ...tags, '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-threads', '2', '-movflags', '+faststart', tmp], true);
  p.stdin.on('error', () => {});
  for (let f = 0; f < film.frames; f++) { film.frame(c, f); const px = c.getImageData(0, 0, film.W, film.H).data; if (!p.stdin.write(Buffer.from(px.buffer, px.byteOffset, px.byteLength))) await Promise.race([new Promise((r) => p.stdin.once('drain', r)), done]); }
  p.stdin.end(); await done; renameSync(tmp, to);
}
function preview(row, shape, to) {
  const film = new Film(row, shape, createCanvas), canvas = createCanvas(film.W, film.H), c = canvas.getContext('2d'), at = [130, ...film.starts.map((s) => s + 130), film.frames - 1], w = Math.round(film.W / 3), h = Math.round(film.H / 3), sheet = createCanvas(at.length * (w + 12) + 12, h + 24), s = sheet.getContext('2d');
  s.fillStyle = '#777'; s.fillRect(0, 0, sheet.width, sheet.height); at.forEach((f, i) => { film.frame(c, f); s.drawImage(canvas, 12 + i * (w + 12), 12, w, h); }); writeFileSync(to, sheet.toBuffer('image/png'));
}

if (!isMainThread) {
  parentPort.on('message', async ({ raw, shape, to, still }) => {
    try { const { row } = await prepare(raw); still ? preview(row, shape, to) : await movie(row, shape, to); parentPort.postMessage({}); } catch (e) { parentPort.postMessage({ error: e.message }); }
  });
} else if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? '' : process.argv[i + 1] ?? ''; }, still = process.argv.includes('--preview');
  const all = parse(readFileSync(arg('--list') || join(HERE, 'list/videos.csv'))), only = arg('--only').split(/[\s,]+/).filter(Boolean), rows = only.length ? all.filter((r) => only.includes(r.file)) : all;
  const missing = only.filter((n) => !all.some((r) => r.file === n)), seen = new Set(), jobs = []; let faults = 0;
  const complain = (m) => { faults++; console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : ''}${m}`); };
  for (const n of missing) complain(`There is no row named "${n}"`); if (!rows.length) complain('The list has no videos to make');
  const code = createHash('sha256'); for (const f of ['make.mjs', 'site/design.js']) code.update(readFileSync(join(HERE, f))); const version = code.digest('hex');
  for (const raw of rows) {
    const { row, problems, files } = await prepare({ ...raw, file: raw.file ?? '' }); if (seen.has(raw.file?.toLowerCase())) problems.push('another row has the same file name'); seen.add(raw.file?.toLowerCase());
    if (problems.length) { complain(`Row ${raw.line} (${raw.file || 'no name'}): ${problems.join('; ')}`); continue; }
    const { line, ...rest } = raw; for (const shape of row.shapes) jobs.push({ raw, shape, name: `${raw.file}-${shape}`, points: row.points.length, id: createHash('sha256').update(JSON.stringify([version, rest, files, shape])).digest('hex') });
  }
  if (faults) { console.error('Nothing was made. Fix the list and run it again.'); process.exit(1); }
  console.log(`${rows.length} row${rows.length > 1 ? 's' : ''} checked, ${jobs.length} video${jobs.length > 1 ? 's' : ''}`); if (process.argv.includes('--check')) process.exit(0);
  if (!still) { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { console.error('FFmpeg is not installed.'); process.exit(1); } if (!existsSync(join(HERE, 'site/sound/5.m4a'))) { console.error('The soundtrack is missing. Run: npm run sound'); process.exit(1); } }
  mkdirSync(OUT, { recursive: true }); const book = join(OUT, '.made.json'), made = existsSync(book) ? JSON.parse(readFileSync(book)) : {}, target = (j) => join(OUT, still ? `${j.name}-preview.png` : `${j.name}.mp4`);
  const todo = still ? [...jobs] : jobs.filter((j) => made[j.name] !== j.id || !existsSync(target(j))); if (todo.length < jobs.length) console.log(`${jobs.length - todo.length} already made and unchanged`);
  const count = Math.max(1, Math.min(todo.length, Number(process.env.WORKERS) || Math.min(4, Math.max(1, availableParallelism() - 1)))); let finished = 0, failed = 0; const total = todo.length;
  await Promise.all(Array.from({ length: count }, async () => {
    if (!todo.length) return; const w = new Worker(fileURLToPath(import.meta.url));
    for (let j; (j = todo.shift());) {
      const t = Date.now(), r = await new Promise((ok) => { w.once('message', ok); w.once('error', (e) => ok({ error: e.message })); w.postMessage({ raw: j.raw, shape: j.shape, to: target(j), still }); }); w.removeAllListeners('error'); w.removeAllListeners('message');
      if (r.error) { failed++; rmSync(target(j).replace(/\.mp4$/, '.part.mp4'), { force: true }); console.error(`${j.name}: ${r.error}`); continue; }
      if (!still) { made[j.name] = j.id; writeFileSync(book, JSON.stringify(made, null, 1)); } console.log(`${++finished}/${total}  ${basename(target(j))}  ${Math.round((Date.now() - t) / 1000)} s`);
    }
    await w.terminate();
  }));
  if (!still) writeFileSync(join(OUT, 'CREDIT - paste this with every video.txt'), `${CREDIT}\n`); process.exit(failed ? 1 : 0);
}
