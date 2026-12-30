import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { hit, place, wrap, fmtDate, dropSpecks, crop } from './public/layout.js'

const item = (id, more) => ({ id, x: 0.5, y: 0.5, w: 200, h: 100, s: 1, r: 0, z: 1, ...more })
assert.equal(hit([item('a')], 0.5, 0.5, 2).id, 'a')
assert.equal(hit([item('a')], 0.5, 0.53, 2), undefined, 'below the item')
assert.equal(hit([item('a', { r: Math.PI / 2 })], 0.5, 0.53, 2).id, 'a', 'turned on its side it reaches further down')
assert.equal(hit([item('a', { z: 5 }), item('b')], 0.5, 0.5, 2).id, 'a', 'topmost wins')

const spots = []
for (let i = 0; i < 12; i++) spots.push(place(spots))
assert.equal(new Set(spots.map(s => s.x + ',' + s.y)).size, 12, '12 goals get 12 different spots')
assert.ok(spots.every(s => s.y >= 0.4), 'clear of the clock')

const len = t => t.length
assert.deepEqual(wrap(len, 'Read 24 books', 8), ['Read 24', 'books'])
assert.deepEqual(wrap(len, 'abcdefghij', 4), ['abcd', 'efgh', 'ij'])
assert.deepEqual(wrap(len, '  ', 4), [])

assert.equal(fmtDate('2027-10-03'), '3 Oct 2027')
assert.equal(fmtDate(''), '')

assert.deepEqual(crop(4000, 1000, 500, 1000, 0.5, 0.5), [1750, 0, 500, 1000], 'wide picture: middle, full height')
assert.deepEqual(crop(4000, 1000, 500, 1000, 1, 1), [3500, 0, 500, 1000], 'right edge')
assert.deepEqual(crop(500, 3000, 500, 1000, 0, 0), [0, 0, 500, 1000], 'tall picture: top')

const alpha = new Uint8ClampedArray(400)
for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) alpha[y * 20 + x] = 200
for (let x = 0; x < 12; x++) alpha[10 * 20 + x] = 200
alpha[2 * 20 - 1] = 200
dropSpecks(alpha, 20)
assert.equal(alpha.filter(Boolean).length, 48, 'both subjects stay, the speck goes')
assert.equal(alpha[2 * 20 - 1], 0)

const read = f => readFileSync('public/' + f, 'utf8')
const refs = ['index.html', 'style.css', 'app.js', 'samples.js', 'draw.js', 'cutout.js', 'cutout-worker.js'].flatMap(f =>
  [...read(f).matchAll(/(?:src|href)="([\w./-]+)"|url\(([\w./-]+)\)|'\.\/([\w./-]+\.m?js|[\w./-]+\.onnx)'/g)].map(m => m[1] ?? m[2] ?? m[3]))
for (const f of [...refs, 'cutout/ort-wasm-simd-threaded.wasm']) assert.ok(existsSync('public/' + f), 'missing ' + f)
assert.equal(statSync('public/cutout/isnet.onnx').size, Number(read('cutout-worker.js').match(/MODEL_BYTES = (\d+)/)[1]))
console.log(`ok, ${refs.length} file references checked`)
