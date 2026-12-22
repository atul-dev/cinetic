// The website. Everything happens in this page: there is no server, account or AI behind it.
import { ART, check, Film, FPS, LIMITS, OPEN, POINT, readLogo, readPhoto, theme, thumbnail } from './design.js';

const $ = (id) => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const EXAMPLE = { brand: 'Harbor Bakery', opening: 'Bread worth *getting up* for', points: ['Baked fresh from *5 am*', 'Sourdough, rolls and *warm pastries*', 'Order today, collect *tomorrow*', 'Open *every day*', 'Come and *say hello*'], closing: 'Your corner bakery', contact: 'harborbakery.example' };
const NAMES = { ripples: 'Ripples', waves: 'Waves', growth: 'Growing bars', route: 'Route', mosaic: 'Mosaic', sunrise: 'Sunrise', dots: 'Dots' }, MAX_FILE = 25e6;
const state = { shape: 'vertical', color: '#1F5C4D', accent: '#F2A33A', dark: false, brand: '', opening: '', closing: '', contact: '', logo: null, points: ['sunrise', 'mosaic', 'route'].map((art) => ({ text: '', art, photo: null })) };
try { // words and colours survive a refresh, on this device only
  const kept = JSON.parse(localStorage.getItem('video-draft') ?? 'null');
  if (kept) { for (const k of ['brand', 'opening', 'closing', 'contact']) if (typeof kept[k] === 'string') state[k] = kept[k].slice(0, 200); for (const k of ['color', 'accent']) if (/^#[0-9a-f]{6}$/i.test(kept[k])) state[k] = kept[k]; if (['wide', 'vertical', 'square'].includes(kept.shape)) state.shape = kept.shape; state.dark = kept.dark === true;
    if (Array.isArray(kept.points) && kept.points.length) state.points = kept.points.slice(0, LIMITS.points).map((p, i) => ({ text: String(p?.text ?? '').slice(0, 200), art: ART.includes(p?.art) ? p.art : ART[i], photo: null })); }
} catch { /* private browsing: start fresh */ }

const row = (example) => ({
  file: 'video', brand: state.brand || (example ? EXAMPLE.brand : ''), opening: state.opening || (example ? EXAMPLE.opening : ''), closing: state.closing || (example && !started() ? EXAMPLE.closing : ''), contact: state.contact || (example && !started() ? EXAMPLE.contact : ''),
  points: state.points.map((p, i) => ({ text: p.text || (example ? EXAMPLE.points[i] : ''), picture: p.photo ?? p.art })), color: state.color, accent: state.accent, look: state.dark ? 'dark' : 'light', logo: state.logo,
});
const started = () => [state.brand, state.opening, ...state.points.map((p) => p.text)].some((t) => t.trim());

// ---------------------------------------------------------------- preview
const screen = $('preview'), pen = screen.getContext('2d'); let film, at = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, last = 0, busy = false, stale = true;
function rebuild() {
  let r = row(true); const wrong = check(r); if (wrong.length) { // while a line is invalid, keep the rest of the preview alive
    const usable = (t, spare) => t.replace(/\*/g, '').trim() && !check({ ...EXAMPLE, points: [{ text: t }], color: '#000000' }).length ? t : spare;
    r = { ...r, brand: check({ ...EXAMPLE, brand: r.brand, points: [{ text: 'a' }], color: '#000000' }).length ? EXAMPLE.brand : r.brand, opening: check({ ...EXAMPLE, opening: r.opening, points: [{ text: 'a' }], color: '#000000' }).length ? EXAMPLE.opening : r.opening, points: r.points.map((p, i) => ({ ...p, text: usable(p.text, EXAMPLE.points[i]) })) };
    for (const k of ['closing', 'contact']) if (check({ ...EXAMPLE, [k]: r[k], points: [{ text: 'a' }], color: '#000000' }).length) r[k] = '';
  }
  film = new Film(r, state.shape, canvas); if (screen.width !== film.W || screen.height !== film.H) { screen.width = film.W; screen.height = film.H; document.documentElement.style.setProperty('--shape', film.W / film.H); }
  at = Math.min(at, film.frames - 1); $('seek').max = film.frames - 1; const sizes = [OPEN, ...film.starts.map(() => POINT), film.frames - film.end];
  if ($('parts').childElementCount !== sizes.length) $('parts').replaceChildren(...sizes.map((s) => { const i = el('i'); i.style.flexGrow = s; return i; })); stale = true;
}
function show() {
  film.frame(pen, at, false); $('seek').value = at; $('seek').setAttribute('aria-valuetext', `${(at / FPS).toFixed(1)} of ${film.seconds} seconds`);
  [0, ...film.starts, film.end, film.frames].forEach((s, i, all) => { if (i + 1 < all.length) $('parts').children[i].style.setProperty('--p', Math.min(1, Math.max(0, (at - s) / (all[i + 1] - s)))); }); stale = false;
}
function tick(now) { if (!busy && document.visibilityState === 'visible') { if (playing) { at = (at + Math.min(6, (now - last) * FPS / 1000)) % film.frames; stale = true; } if (stale) show(); } last = now; requestAnimationFrame(tick); }
function setPlaying(on) { playing = on; $('play').classList.toggle('paused', !on); $('play').setAttribute('aria-label', on ? 'Pause preview' : 'Play preview'); }
const jump = (f) => { setPlaying(false); at = f; stale = true; };
$('play').onclick = () => setPlaying(!playing); $('seek').oninput = (e) => jump(Number(e.target.value));

// ---------------------------------------------------------------- the form, in the order things are seen
const fields = {};
function field(key, label, max, value, set, moment, hint = '', placeholder = '') {
  const id = `f-${key}`, input = el('input', { type: 'text', id, value, placeholder: placeholder.replace(/\*/g, ''), maxLength: max + 20 }), count = el('span', { className: 'count' }), error = el('p', { className: 'error', id: `${id}-error`, hidden: true });
  const tally = () => { const n = [...input.value.replace(/\*/g, '')].length; count.textContent = n ? `${n} of ${max}` : ''; count.classList.toggle('over', n > max); };
  input.oninput = () => { set(input.value); tally(); error.hidden = true; box.classList.remove('wrong'); input.removeAttribute('aria-invalid'); changed(); }; input.onfocus = () => jump(moment()); input.setAttribute('aria-describedby', error.id);
  const box = el('div', { className: 'field' }, el('div', { className: 'top' }, el('label', { htmlFor: id, textContent: label }), count), input, error); if (hint) error.before(el('p', { className: 'hint', textContent: hint })); tally(); fields[key] = { box, input, error }; return box;
}
async function open(file, read) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP picture.'); if (file.size > MAX_FILE) throw new Error('That picture is over 25 MB. Choose a smaller one.');
  let image; try { image = await createImageBitmap(file); } catch { throw new Error('That picture could not be opened. Try saving it as a JPG.'); } const made = read(image, canvas); image.close(); if (!made) throw new Error('That picture is empty.'); return made;
}
function chooser(text, done, fail, chosen) { const input = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', ariaLabel: text }); input.onchange = async () => { const f = input.files[0]; input.value = ''; if (!f) return; try { await done(f); } catch (e) { fail(e.message); } }; return el('label', {}, input, el('span', { className: `photo${chosen ? ' has' : ''}`, textContent: text })); }
function complain(key, message) { const f = fields[key]; f.error.textContent = message; f.error.hidden = false; f.box.classList.add('wrong'); f.input.setAttribute('aria-invalid', 'true'); }

function draw() {
  for (const k in fields) delete fields[k];
  const lines = [field('brand', 'Business name', LIMITS.brand, state.brand, (v) => { state.brand = v; }, () => film.frames - 1, '', EXAMPLE.brand), field('opening', 'Opening line', LIMITS.opening, state.opening, (v) => { state.opening = v; }, () => 130, 'Put a * on each side of words you want in the highlight colour.', EXAMPLE.opening)];
  state.points.forEach((p, i) => {
    const key = `point_${i + 1}`, moment = () => film.starts[i] + 130, box = field(key, `Message ${i + 1}`, LIMITS.point, p.text, (v) => { p.text = v; }, moment, '', EXAMPLE.points[i]), strip = el('div', { className: 'pictures', role: 'radiogroup', ariaLabel: `Picture for message ${i + 1}` });
    for (const name of ART) { const c = canvas(104, 104), r = el('input', { type: 'radio', name: `art-${i}`, value: name, checked: !p.photo && p.art === name, ariaLabel: NAMES[name] }); c.dataset.art = name; r.onchange = () => { p.art = name; p.photo = null; const l = strip.querySelector('.photo'); l.classList.remove('has'); l.textContent = 'Your photo'; changed(); jump(moment()); }; strip.append(el('label', { title: NAMES[name] }, r, c)); }
    strip.append(chooser(p.photo ? 'Change photo' : 'Your photo', async (f) => { p.photo = await open(f, readPhoto); draw(); changed(); jump(moment()); }, (m) => complain(key, m), p.photo)); box.append(strip);
    if (state.points.length > 1) box.append(el('button', { type: 'button', className: 'remove', textContent: `Remove message ${i + 1}`, onclick: () => { state.points.splice(i, 1); draw(); changed(); $('add').focus(); } })); lines.push(box);
  });
  $('lines').replaceChildren(...lines); $('add').hidden = state.points.length >= LIMITS.points;
  const end = () => film.frames - 1, logo = field('closing', 'Closing line, if you want one', LIMITS.closing, state.closing, (v) => { state.closing = v; }, end, '', EXAMPLE.closing), contact = field('contact', 'How to reach you, if you want it shown', LIMITS.contact, state.contact, (v) => { state.contact = v; }, end, 'A website, phone number or address. Anyone who sees the video will see this.', EXAMPLE.contact);
  const strip = el('div', { className: 'pictures' }, chooser(state.logo ? 'Change logo' : 'Add your logo', async (f) => { state.logo = await open(f, readLogo); draw(); changed(); jump(end()); }, (m) => complain('contact', m), state.logo));
  if (state.logo) strip.append(el('button', { type: 'button', className: 'remove', textContent: 'Remove logo', onclick: () => { state.logo = null; draw(); changed(); } })); contact.append(strip); $('ending').replaceChildren(logo, contact); thumbs();
}
function thumbs() { const r = { color: state.color, accent: state.accent }; document.querySelectorAll('canvas[data-art]').forEach((c) => thumbnail(c.getContext('2d'), c.dataset.art, c.width, c.height, 118, r)); }
function changed() {
  rebuild(); $('status').textContent = ''; try { localStorage.setItem('video-draft', JSON.stringify({ ...state, logo: undefined, points: state.points.map(({ text, art }) => ({ text, art })) })); } catch { /* not kept */ }
}
function paint() { for (const [k, v] of Object.entries(theme({ color: state.color, accent: state.accent }))) document.documentElement.style.setProperty(`--${k}`, v); thumbs(); }
$('add').onclick = () => { const used = state.points.map((p) => p.art); state.points.push({ text: '', art: ART.find((a) => !used.includes(a)), photo: null }); draw(); changed(); fields[`point_${state.points.length}`].input.focus(); };
for (const k of ['color', 'accent']) { $(k).value = state[k]; $(k).oninput = (e) => { state[k] = e.target.value; paint(); changed(); }; } $('dark').checked = state.dark; $('dark').onchange = (e) => { state.dark = e.target.checked; changed(); };
for (const r of document.querySelectorAll('[name=shape]')) { r.checked = r.value === state.shape; r.onchange = () => { state.shape = r.value; changed(); }; }

// ---------------------------------------------------------------- making the video
let stopped = false, address, blob; const breathe = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
async function encoder(W, H) {
  if (!window.VideoEncoder) return null;
  for (const fps of [60, 30]) for (const codec of ['avc1.64002a', 'avc1.4d002a', 'avc1.42002a']) { try { if ((await VideoEncoder.isConfigSupported({ codec, width: W, height: H, framerate: fps, bitrate: 9e6 })).supported) return { fps, codec }; } catch { /* try the next */ } } return null;
}
async function make(progress) {
  const r = row(false), movie = new Film(r, state.shape, canvas), how = await encoder(movie.W, movie.H); if (!how) throw new Error('This browser cannot make videos. Open this page in an up-to-date Chrome, Edge or Safari.');
  const M = await import('./vendor/mediabunny.mjs'), reply = await fetch(`sound/${r.points.length}.m4a`); if (!reply.ok) throw new Error('The music did not load. Check your connection and try again.');
  const sound = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(await reply.blob()) }), track = await sound.getPrimaryAudioTrack(), page = canvas(movie.W, movie.H), c = page.getContext('2d', { alpha: false });
  const output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() }), video = new M.CanvasSource(page, { codec: 'avc', fullCodecString: how.codec, bitrate: 9e6, keyFrameInterval: 2, latencyMode: 'quality' }), audio = new M.EncodedAudioPacketSource(track.codec);
  output.addVideoTrack(video, { frameRate: how.fps }); output.addAudioTrack(audio);
  try {
    await output.start(); const meta = { decoderConfig: await track.getDecoderConfig() }; for await (const p of new M.EncodedPacketSink(track).packets()) await audio.add(p, meta); audio.close();
    const step = FPS / how.fps, total = movie.frames / step; for (let i = 0; i < total; i++) { if (stopped) { await output.cancel(); return null; } movie.frame(c, i * step); await video.add(i / how.fps, 1 / how.fps); if (i % 4 === 0) { progress(i / total); await breathe(); } } video.close(); await output.finalize();
  } catch (e) { if (output.state !== 'canceled' && output.state !== 'finalized') await output.cancel().catch(() => {}); throw e; }
  return new Blob([output.target.buffer], { type: 'video/mp4' });
}
$('form').onsubmit = async (e) => {
  e.preventDefault(); if (busy) return; const r = row(false), names = { brand: 'Business name', opening: 'Opening line', closing: 'Closing line', contact: 'Contact' }; let problems = check(r);
  if (!problems.length) problems = new Film(r, state.shape, canvas).tooLong.map((k) => `${k} does not fit this shape. Use fewer or shorter words`);
  if (problems.length) { let first; for (const p of problems) { const key = p.split(' ')[0]; if (!fields[key]) continue; const name = names[key] ?? `Message ${key.slice(6)}`; complain(key, p.endsWith('is empty') ? (key === 'brand' ? 'Add your business name.' : key === 'opening' ? 'Add an opening line.' : 'Write this message, or remove it.') : `${name}${p.slice(key.length)}.`); first ??= key; } $('status').textContent = 'Fix the lines marked in red, then make the video.'; fields[first]?.input.focus(); return; }
  busy = true; stopped = false; $('done').hidden = true; $('make').disabled = true; $('stop').hidden = $('progress').hidden = false; $('progress').value = 0; $('status').textContent = 'Making your video. Keep this page open.'; let lock; try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not available */ }
  try {
    const began = performance.now(); blob = await make((p) => { $('progress').value = p; if (p > .08) { const left = (performance.now() - began) / 1000 * (1 - p) / p; $('status').textContent = `Making your video, about ${left < 10 ? 'a few' : Math.ceil(left / 10) * 10} seconds left. Keep this page open.`; } });
    if (!blob) $('status').textContent = 'Stopped. Nothing was saved.'; else {
      if (address) URL.revokeObjectURL(address); address = URL.createObjectURL(blob); const name = `${state.brand.trim().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'video'}-${state.shape}.mp4`; $('result').src = address; Object.assign($('save'), { href: address, download: name });
      const file = new File([blob], name, { type: 'video/mp4' }); $('share').hidden = !navigator.canShare?.({ files: [file] }); $('share').onclick = () => navigator.share({ files: [file] }).catch(() => {}); $('status').textContent = ''; $('done').hidden = false; $('done').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('save').focus({ preventScroll: true });
    }
  } catch (err) { console.error(err); $('status').textContent = /browser|music/.test(err.message) ? err.message : 'The video could not be finished. Close other tabs and try again.'; }
  finally { busy = false; stale = true; $('make').disabled = false; $('stop').hidden = $('progress').hidden = true; lock?.release().catch(() => {}); }
};
$('stop').onclick = () => { stopped = true; }; $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('credit').textContent); $('copy').textContent = 'Copied'; } catch { getSelection().selectAllChildren($('credit')); $('copy').textContent = 'Selected. Copy it now'; } setTimeout(() => { $('copy').textContent = 'Copy music credit'; }, 2500); };

try { await Promise.all([document.fonts.load('20px VideoBold', 'Aक'), document.fonts.load('20px VideoMedium', 'Aक')]); } catch { /* falls back to a system font */ }
rebuild(); draw(); paint(); setPlaying(playing); if (!playing) at = 130; requestAnimationFrame(tick);
