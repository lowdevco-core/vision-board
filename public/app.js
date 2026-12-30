import { clamp, crop, hit, place } from './layout.js'
import { NOTES, paperOf, texture, sprite, compose } from './draw.js'
import { cutout, progress } from './cutout.js'
import { SHOW } from './samples.js'

const MAX = 12
const $ = id => document.getElementById(id)
const view = $('view'), phone = $('phone')

let state = { board: 'cork', phone: '', sample: true, goals: [], picture: null, focus: 0.5, dim: 0.2, paper: 0 }
const live = new Map()
let tex, picture, selected, saveTimer, toastTimer, frame

const tilt = () => (Math.random() - 0.5) * 0.16
const newGoal = more => {
  const { x, y } = place(state.goals)
  return { id: crypto.randomUUID(), kind: 'note', text: '', date: '', x, y, s: state.goals.length < 4 ? 1.15 : 0.85, r: tilt(), z: top() + 1, seed: Math.random() * 1e6 | 0, paper: state.paper, photo: null, cut: null, ...more }
}
const top = () => Math.max(0, ...state.goals.map(g => g.z))
const find = id => state.goals.find(g => g.id === id)

function toast(text, undo) {
  $('toast').firstElementChild.textContent = text
  $('undo').hidden = !undo
  $('undo').onclick = () => { $('toast').hidePopover(); undo(); change() }
  $('toast').hidePopover()
  $('toast').showPopover()
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('toast').hidePopover(), 6000)
}

const db = new Promise((ok, no) => {
  const r = indexedDB.open('vision-board', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv')
  r.onsuccess = () => ok(r.result)
  r.onerror = () => no(r.error)
})
const kv = async (mode, run) => {
  const store = (await db).transaction('kv', mode).objectStore('kv')
  return new Promise((ok, no) => { const r = run(store); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
}
function save() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => kv('readwrite', s => s.put(state, 'board')).catch(e => {
    console.warn('save:', e)
    toast('This browser can’t keep your board. Download it before you leave.')
  }), 300)
}

const size = () => phone.value.split('x').map(Number)

function items() {
  return state.goals.map(g => {
    const l = live.get(g.id), key = [g.kind, g.text, g.date, g.paper, !!l.cut].join('|')
    if (l.key !== key) { l.key = key; l.art = sprite(g, l.photo, l.cut); thumb(g.id, l.art) }
    return { ...g, art: l.art, w: l.art.w, h: l.art.h }
  })
}

function draw() {
  frame = 0
  const dpr = Math.min(devicePixelRatio, 3), W = Math.round(view.clientWidth * dpr), H = Math.round(view.clientHeight * dpr)
  if (view.width !== W || view.height !== H) { view.width = W; view.height = H }
  compose(view.getContext('2d'), W, H, tex, state, items(), selected)
  for (const b of document.querySelectorAll('[data-do]')) b.disabled = !selected
  $('sampleNote').hidden = !state.sample || !state.goals.length
  $('shuffle').disabled = state.goals.length < 2
  $('count').textContent = state.goals.length ? `${state.goals.length} of ${MAX}` : ''
  for (const li of $('goals').children) li.classList.toggle('on', li.id === selected)
}
const render = () => { frame ||= requestAnimationFrame(draw) }
const change = () => { render(); save() }

function thumb(id, art) {
  const c = $(id).querySelector('canvas'), k = Math.min(c.width / art.w, c.height / art.h), w = art.w * k, h = art.h * k
  c.getContext('2d').clearRect(0, 0, c.width, c.height)
  c.getContext('2d').drawImage(art.c, (c.width - w) / 2, (c.height - h) / 2, w, h)
}

function drawWall() {
  const c = $('wall'), dpr = Math.min(devicePixelRatio, 2)
  c.width = c.clientWidth * dpr
  c.height = c.clientHeight * dpr
  if (c.width && c.height) compose(c.getContext('2d'), c.width, c.height, tex, state, [])
}

function setBoard(kind) {
  state.board = kind
  tex = kind === 'custom' ? picture : texture(kind, 1440, 3240)
  document.body.dataset.board = kind
  document.querySelector(`[name=board][value=${kind}]`).checked = true
  $('adjust').hidden = kind !== 'custom'
  drawWall()
}

function showPicture() {
  $('ownBoard').hidden = !picture
  $('pictureLabel').textContent = picture ? 'Change' : 'Add image'
  $('focus').value = state.focus
  $('dim').value = state.dim
  if (picture) swatch($('ownBoard').querySelector('canvas'), picture)
}

const swatch = (c, img) => c.getContext('2d').drawImage(img, ...crop(img.width, img.height, c.width, c.height, 0.5, 0.5), 0, 0, c.width, c.height)

async function addPicture(file) {
  try {
    picture = toCanvas(await createImageBitmap(file), 3240)
    state.picture = await toBlob(picture, 'image/jpeg', 0.9)
    state.focus = 0.5
    showPicture()
    setBoard('custom')
    change()
  } catch (e) {
    console.warn('board picture:', e)
    toast(`Couldn’t open ${file.name}. Save it as a JPG and try again.`)
  }
}

function setPhone() {
  const [w, h] = size()
  $('stage').style.setProperty('--ratio', w / h)
}

const toCanvas = (img, max) => {
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c
}
const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Could not make the image')), type, q))

function status(id, text) {
  const p = $(id)?.querySelector('.status')
  if (p) p.textContent = text
}

function addRow(g, before) {
  const li = $('row').content.cloneNode(true).firstElementChild
  const [text, date] = li.querySelectorAll('.fields input'), styles = li.querySelector('.styles'), papers = li.querySelector('.papers')
  li.id = g.id
  text.value = g.text
  date.value = g.date
  text.oninput = () => { g.text = text.value; state.sample = false; change() }
  date.oninput = () => { g.date = date.value; state.sample = false; change() }
  li.onclick = () => select(g.id)
  li.onkeyup = e => { if (e.key === 'Tab') select(g.id) }
  li.querySelector('.remove').onclick = e => { e.stopPropagation(); remove(g) }
  if (g.photo) for (const r of styles.querySelectorAll('input')) {
    r.name = 'style-' + g.id
    r.checked = r.value === g.kind
    r.onchange = () => { g.kind = r.value; if (g.kind === 'cutout') cut(g); else status(g.id, ''); keepIn(g); change() }
  } else styles.remove()
  if (g.photo) papers.remove()
  else NOTES.forEach(([colour, , name], i) => {
    const label = document.createElement('label'), r = document.createElement('input')
    Object.assign(r, { type: 'radio', name: 'paper-' + g.id, checked: i === paperOf(g), ariaLabel: name })
    r.onchange = () => { g.paper = state.paper = i; state.sample = false; change() }
    label.title = name
    label.style.background = colour
    label.append(r)
    papers.append(label)
  })
  $('goals').insertBefore(li, before ? $(before.id) : null)
}

function addGoal(g, art = {}) {
  if (state.sample) { state.goals.map(s => s.id).forEach(removeGoal); state.sample = false; Object.assign(g, place([])) }
  state.goals.push(g)
  live.set(g.id, art)
  addRow(g)
  select(g.id)
  change()
}

function removeGoal(id) {
  state.goals = state.goals.filter(g => g.id !== id)
  live.delete(id)
  $(id).remove()
  if (selected === id) selected = undefined
}

function remove(g) {
  const i = state.goals.indexOf(g), l = live.get(g.id)
  removeGoal(g.id)
  change()
  toast(`Removed ${g.text ? `“${g.text}”` : 'a goal'}`, () => {
    if (!room()) return
    state.goals.splice(i, 0, g)
    live.set(g.id, l)
    l.key = ''
    addRow(g, state.goals[i + 1])
    if (g.kind === 'cutout') cut(g)
  })
}

function shuffle() {
  const was = state.goals.map(g => [g, g.x, g.y, g.r]), done = []
  for (const g of state.goals.toSorted(() => Math.random() - 0.5)) {
    const { x, y } = place(done)
    Object.assign(g, { x: x + (Math.random() - 0.5) * 0.08, y: y + (Math.random() - 0.5) * 0.05, r: tilt() })
    keepIn(g)
    done.push(g)
  }
  change()
  toast('Shuffled your board', () => was.forEach(([g, x, y, r]) => Object.assign(g, { x, y, r })))
}

function keepIn(g) {
  const half = Math.min(0.5, items().find(i => i.id === g.id).w * g.s / 2000 + 0.02)
  g.x = clamp(g.x, half, 1 - half)
}

function select(id) {
  if (id && !find(id)) return
  if (id && id !== selected) find(id).z = top() + 1
  selected = id
  change()
}

const room = () => state.sample || state.goals.length < MAX || toast(`A board holds ${MAX} goals. Remove one to add another.`)

async function addPhotos(files, kind = 'cutout') {
  for (const file of files) {
    if (!room()) return
    try {
      const photo = toCanvas(await createImageBitmap(file), 1600)
      const g = newGoal({ kind, photo: await toBlob(photo, 'image/jpeg', 0.9) })
      addGoal(g, { photo })
      keepIn(g)
      if (kind === 'cutout') cut(g)
    } catch (e) {
      console.warn('photo:', e)
      toast(`Couldn’t open ${file.name}. Save it as a JPG and try again.`)
    }
  }
}

const cutting = new Set()
async function cut(g) {
  if (g.cut) return
  status(g.id, 'Finding the subject…')
  if (cutting.has(g.id)) return
  cutting.add(g.id)
  const l = live.get(g.id)
  let problem = ''
  try {
    const c = await cutout(l.photo)
    if (c) {
      g.cut = await toBlob(c, 'image/png')
      l.cut = c
    } else problem = 'No clear subject in this photo, so it’s shown as a print.'
  } catch (e) {
    console.warn('cut-out:', e)
    problem = 'The cut-out didn’t work, so this is shown as a print. Choose Cut-out to try again.'
  }
  cutting.delete(g.id)
  if (!find(g.id)) return
  if (problem && g.kind === 'cutout') { g.kind = 'print'; $(g.id).querySelector('[value=print]').checked = true }
  status(g.id, problem)
  change()
}
progress.notify = part => cutting.forEach(id => status(id, part < 1 ? `Getting the cut-out tool, first time only: ${Math.round(part * 100)}%` : 'Finding the subject…'))

await Promise.all(['700 40px Caveat', '700 40px "Barlow Condensed"'].map(f => document.fonts.load(f)))
const saved = await kv('readonly', s => s.get('board')).catch(e => console.warn('load:', e))
const open = async (blob, max) => blob && toCanvas(await createImageBitmap(blob), max)
if (saved) state = { ...state, ...saved }
else for (const [key, spot] of [['pass', { x: 0.37, y: 0.39, r: -0.05, s: 1.1 }], ['cutout', { x: 0.72, y: 0.66, r: 0.05, s: 0.95 }], ['note', { x: 0.27, y: 0.68, r: -0.04, s: 1.1 }]]) {
  const { photo, cut, ...goal } = SHOW[key]
  state.goals.push(newGoal({ ...goal, ...spot, photo: photo ? await toBlob(photo(), 'image/jpeg', 0.9) : null, cut: cut ? await toBlob(cut(), 'image/png') : null }))
}
for (const g of state.goals) live.set(g.id, { photo: await open(g.photo, 1600), cut: await open(g.cut, 1600) })
picture = await open(state.picture, 3240).catch(e => console.warn('board picture:', e))
if (state.board === 'custom' && !picture) state.board = 'cork'
const own = `${Math.round(screen.width * devicePixelRatio)}x${Math.round(screen.height * devicePixelRatio)}`
for (const v of [own, state.phone]) if ([...phone.options].some(o => o.value === v)) phone.value = v
showPicture()
setBoard(state.board)
setPhone()
state.goals.forEach(g => addRow(g))
for (const g of state.goals) if (g.kind === 'cutout') cut(g)

const at = e => { const b = view.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] }
const under = e => hit(items(), ...at(e), view.clientHeight / view.clientWidth)
const compact = matchMedia('(max-width: 880px)')
const still = () => compact.matches && !$('stage').classList.contains('full')
function arrange(on) {
  $('stage').classList.toggle('full', on)
  $('grow').querySelector('span').textContent = on ? 'Done' : 'Arrange goals'
}
view.onclick = e => {
  if (!still()) return
  const g = under(e)
  arrange(true)
  select(g?.id)
}

const fingers = new Map()
const span = () => {
  const [a, b] = [...fingers.values()]
  return { far: Math.hypot(b[0] - a[0], b[1] - a[1]), turn: Math.atan2(b[1] - a[1], b[0] - a[0]) }
}
let drag, pinch

view.onpointerdown = e => {
  if (still()) return
  fingers.set(e.pointerId, [e.clientX, e.clientY])
  if (drag) {
    if (fingers.size === 2) pinch = { ...span(), s: drag.g.s, r: drag.g.r }
    return
  }
  const [x, y] = at(e), g = find(under(e)?.id)
  select(g?.id)
  if (!g) return
  view.setPointerCapture(e.pointerId)
  drag = { g, dx: g.x - x, dy: g.y - y, x, y }
}
view.onpointermove = e => {
  if (!drag) return
  fingers.set(e.pointerId, [e.clientX, e.clientY])
  if (pinch) {
    const now = span()
    drag.g.s = clamp(pinch.s * now.far / pinch.far, 0.35, 2.6)
    drag.g.r = pinch.r + now.turn - pinch.turn
    drag.moved = true
  } else {
    const [x, y] = at(e)
    if (Math.hypot(x - drag.x, y - drag.y) > 0.01) drag.moved = true
    drag.g.x = clamp(x + drag.dx, 0, 1)
    drag.g.y = clamp(y + drag.dy, 0, 1)
  }
  render()
}
view.onpointerup = view.onpointercancel = () => {
  fingers.clear()
  pinch = undefined
  if (!drag) return
  if (!drag.moved && !compact.matches) $(drag.g.id).scrollIntoView({ block: 'nearest' })
  drag = undefined
  save()
}
view.addEventListener('touchstart', e => { if (!still() && under(e.touches[0])) e.preventDefault() }, { passive: false })

const ACTIONS = {
  remove,
  smaller: g => { g.s = clamp(g.s / 1.12, 0.35, 2.6) },
  bigger: g => { g.s = clamp(g.s * 1.12, 0.35, 2.6) },
  left: g => { g.r -= Math.PI / 36 },
  right: g => { g.r += Math.PI / 36 },
  ArrowLeft: g => { g.x = clamp(g.x - 0.01, 0, 1) },
  ArrowRight: g => { g.x = clamp(g.x + 0.01, 0, 1) },
  ArrowUp: g => { g.y = clamp(g.y - 0.005, 0, 1) },
  ArrowDown: g => { g.y = clamp(g.y + 0.005, 0, 1) },
}
const KEYS = { '-': 'smaller', '+': 'bigger', '=': 'bigger', '[': 'left', ']': 'right', Delete: 'remove', Backspace: 'remove' }
function act(name) {
  const g = find(selected)
  if (!g || !ACTIONS[name]) return false
  ACTIONS[name](g)
  change()
  return true
}
$('tools').onclick = e => act(e.target.closest('button')?.dataset.do)
$('shuffle').onclick = shuffle
$('grow').onclick = () => arrange(still())

let file
const onPhone = () => matchMedia('(pointer: coarse)').matches
function saveFile() {
  if (onPhone() && navigator.canShare?.({ files: [file] })) {
    navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') toast('Press and hold the picture to save it.') })
    return
  }
  Object.assign(document.createElement('a'), { href: $('result').src, download: file.name }).click()
}

$('download').onclick = async () => {
  if (!state.goals.length) return toast('Your board is empty. Add a photo or write a note first.')
  const blank = state.goals.find(g => g.kind === 'note' && !g.text.trim())
  if (blank) { toast('One note is still empty. Write on it or remove it.'); return $(blank.id).querySelector('input').focus() }
  if (cutting.size) return toast('Still cutting out a photo. Try again in a moment.')
  $('download').disabled = true
  try {
    const [W, H] = size(), c = Object.assign(document.createElement('canvas'), { width: W, height: H })
    compose(c.getContext('2d'), W, H, tex, state, items())
    file = new File([await toBlob(c, 'image/png')], `${document.title.toLowerCase().replaceAll(' ', '-')}-${W}x${H}.png`, { type: 'image/png' })
    URL.revokeObjectURL($('result').src)
    $('result').src = URL.createObjectURL(file)
    const how = phone.selectedOptions[0].text.startsWith('iPhone') ? 'open it in Photos, tap Share, then Use as Wallpaper.' : 'open it in your gallery and choose Set as wallpaper.'
    $('next').textContent = onPhone() ? `Save it, then ${how}` : `Saved to your downloads. Send it to your phone, ${how}`
    $('save').lastChild.data = onPhone() ? 'Save image' : 'Save again'
    $('done').showModal()
    if (!onPhone()) saveFile()
  } catch (e) {
    console.warn('download:', e)
    toast('Couldn’t make the wallpaper. Close other tabs and try again.')
  }
  $('download').disabled = false
}
$('save').onclick = saveFile

const write = () => { if (room()) { const g = newGoal(); addGoal(g); $(g.id).querySelector('input').focus() } }
const showMaker = () => { const { top, bottom } = $('stage').getBoundingClientRect(); if (bottom < 0 || top > innerHeight * 0.6) $('make').scrollIntoView() }
let kind
$('files').onchange = async e => {
  const files = [...e.target.files], as = kind
  e.target.value = ''
  kind = undefined
  await addPhotos(files, as)
  showMaker()
}
$('files').oncancel = () => { kind = undefined }
$('write').onclick = write
for (const b of document.querySelectorAll('[data-pick]')) b.onclick = () => {
  if (b.dataset.pick === 'note') return write()
  kind = b.dataset.pick
  $('files').click()
}
for (const b of document.querySelectorAll('[name=board]')) b.onchange = () => { setBoard(b.value); change() }
$('picture').onchange = e => { const [file] = e.target.files; e.target.value = ''; if (file) addPicture(file) }
for (const key of ['focus', 'dim']) $(key).oninput = e => { state[key] = +e.target.value; drawWall(); change() }
$('dropPicture').onclick = () => { picture = state.picture = null; showPicture(); setBoard('cork'); change() }
phone.onchange = () => { state.phone = phone.value; setPhone(); change() }
new ResizeObserver(render).observe(view)
new ResizeObserver(drawWall).observe($('wall'))

const now = new Date()
$('day').textContent = now.toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })
$('time').textContent = now.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }).replace(/ .*/, '')
$('home').append(...Array.from({ length: 24 }, () => document.createElement('i')))
for (const b of document.querySelectorAll('[name=board]:not([value=custom])')) swatch(b.nextElementSibling, texture(b.value, 288, 360))
for (const el of document.querySelectorAll('[data-art]')) {
  const { photo, cut, ...goal } = SHOW[el.dataset.art]
  el.append(sprite(goal, photo?.(), cut?.()).c)
}
render()
