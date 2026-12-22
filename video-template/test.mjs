// node --test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { parse } from './make.mjs';
import { ART, check, Film, SHAPES } from './site/design.js';

const good = (more = {}) => ({ file: 'a', brand: 'Harbor Bakery', opening: 'Bread worth *getting up* for', points: [{ text: 'Baked fresh', picture: 'waves' }], color: '#1F5C4D', ...more });
const px = (c, w, h) => Buffer.from(c.getImageData(0, 0, w, h).data);

test('a good row passes', () => assert.deepEqual(check(good()), []));
test('unusable rows say what is wrong', () => {
  for (const [more, words] of [[{ brand: ' ' }, /brand is empty/], [{ opening: 'x'.repeat(61) }, /61 characters/], [{ opening: 'a *b c' }, /single \*/], [{ opening: 'hello 😀' }, /cannot draw/], [{ color: 'red' }, /#1F6F54/], [{ color: '#fff;url(x)' }, /#1F6F54/],
    [{ points: [] }, /point_1 is empty/], [{ points: Array(6).fill({ text: 'a', picture: 'dots' }) }, /more than 5/], [{ opening: 'a b c d e f g h i j k' }, /more than 10 words/], [{ look: 'neon' }, /light or dark/]]) assert.match(check(good(more)).join('; '), words);
});
test('Hindi, accents and the rupee sign are allowed', () => assert.deepEqual(check(good({ brand: 'नीर वाटर', opening: 'Café à *₹99*' })), []));
test('spreadsheets from Excel are read', () => {
  assert.deepEqual(parse(Buffer.from('\ufefffile;Point 1\r\na;"x; ""y"""\r\n;\r\n')), [{ line: 2, file: 'a', point_1: 'x; "y"' }]);
  assert.equal(parse(Buffer.from([...Buffer.from('file,brand\na,Caf'), 0xe9]))[0].brand, 'Café');
});
test('the sample list is valid text', () => assert.equal(parse(readFileSync(new URL('./list/videos.csv', import.meta.url))).length, 3));
test('every shape, length and picture draws, and the ending is still', () => {
  for (const shape of Object.keys(SHAPES)) for (let n = 1; n <= 5; n++) {
    const film = new Film(good({ points: Array.from({ length: n }, (_, i) => ({ text: `Message ${i}`, picture: ART[(i + n) % 7] })) }), shape, createCanvas), c = createCanvas(film.W, film.H).getContext('2d'); assert.equal(film.frames, 420 + 180 * n);
    for (const f of [0, 180, film.end - 90, film.end, film.end + 30]) film.frame(c, f);
    film.frame(c, film.frames - 60); const a = px(c, film.W, film.H); film.frame(c, film.frames - 1); assert.ok(a.equals(px(c, film.W, film.H)), `${shape} ${n}`);
  }
});
test('each message is fully hidden by the panel before it changes', () => {
  for (const shape of Object.keys(SHAPES)) for (const brand of ['A', 'Bb', 'Ccc', 'Dddd', 'Eeeee', 'Ffffff']) {
    const film = new Film(good({ brand, points: Array(5).fill({ text: 'Long words filling the whole message space', picture: 'dots' }) }), shape, createCanvas); assert.deepEqual(film.tooLong, []);
    film.spots.forEach(([p], i) => { for (const j of [i - 1, i + 1]) { const b = film.spots[j]?.[1]; if (b) assert.ok(p[0] <= b[0] && p[1] <= b[1] && p[0] + p[2] >= b[0] + b[2] && p[1] + p[3] >= b[1] + b[3]); } });
  }
});
