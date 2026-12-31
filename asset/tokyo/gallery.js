import { createRenderer, initWebGPU } from '../../webgpu.mjs'
import * as T from 'three/webgpu'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const $ = (id) => document.getElementById(id),
  { items, refs } = JSON.parse($('data').textContent)
const el = (tag, txt, cls) => {
  const e = document.createElement(tag)
  if (txt) e.textContent = txt
  if (cls) e.className = cls
  return e
}
const image = (a) => {
  const m = el('img')
  m.loading = 'lazy'
  m.src = a.image
  m.alt = a.name
  return m
}
const place = (a) => a.sites.replace('L000001', '科技館屋上').replace('L000002', '東京駅前').replace(' ', '・')
const filters = ['category', 'status']
const ids = ['site', ...filters, 'term']
for (const field of filters)
  for (const x of new Set(items.map((a) => a[field]))) $(field).append(el('option', x))
function draw() {
  const list = $('cards')
  list.replaceChildren()
  for (const a of items) {
    if (!a.sites.includes($('site').value) || filters.some((k) => $(k).value && $(k).value !== a[k]))
      continue
    if (!(a.id + a.name + a.targets + a.path).toLowerCase().includes($('term').value.toLowerCase().trim()))
      continue
    const btn = el('button', '', 'card'),
      top = el('span', '', 'sub')
    top.append(el('code', a.id), '　' + a.category + '　')
    btn.append(
      image(a),
      top,
      el('b', a.name),
      el('span', place(a) + ' ｜ ' + a.status + (a.slots ? ' ' + a.slots + ' か所' : ''), 'sub'),
    )
    btn.onclick = () => openItem(a)
    btn.dataset.id = a.id
    list.append(btn)
  }
  $('total').textContent = list.childElementCount + ' / ' + items.length + ' 件'
}
for (const id of ids) $(id).oninput = draw
$('clear').onclick = () => {
  for (const id of ids) $(id).value = ''
  draw()
}
let renderer,
  cleanup = () => {},
  serial = 0
$('close').onclick = () => $('pop').close()
$('pop').onclose = () => {
  serial++
  cleanup()
  cleanup = () => {}
}
async function openItem(a) {
  const current = ++serial,
    stage = $('stage'),
    bar = $('actions')
  $('title').textContent = a.name
  $('label').textContent = a.id + '　' + place(a) + '　' + a.status
  $('note').textContent = a.note
  $('path').textContent = a.path + '　' + (a.bytes / 1024).toFixed(1) + ' KiB'
  $('meta').textContent = [
    a.slots ? '配置 ' + a.slots + ' 件' : '',
    a.targets,
    a.optional_links ? '関連箇所 ' + a.optional_links + ' 件' : '',
    a.map_candidates ? '地図上の候補 ' + a.map_candidates + ' 件' : '',
    a.tree_matches ? '樹木台帳 ' + a.tree_matches + ' 本' : '',
    a.spec,
  ]
    .filter(Boolean)
    .join('　／　')
  $('source').replaceChildren()
  for (const k of a.refs.split(' ').filter(Boolean)) {
    const link = el('a', k + ' ' + refs[k].title + ' ↗')
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.href = refs[k].page
    link.title = refs[k].observation
    $('source').append(link)
  }
  bar.replaceChildren()
  stage.replaceChildren(image(a))
  $('pop').showModal()
  if (a.focus) {
    const link = el('a', '景観で見る ↗')
    link.href = '../../landscape/' + a.focus + '/index.html'
    link.href += '?part=' + a.key
    link.target = '_blank'
    link.rel = 'noopener'
    bar.append(link)
  }
  if (a.maps) {
    for (const [i, text] of ['基本色', '法線', '遮蔽・粗さ・金属度'].entries()) {
      const button = el('button', text)
      button.onclick = () => stage.replaceChildren(image({ ...a, image: a.maps[i] }))
      bar.append(button)
    }
  }
  if (!a.path.endsWith('.glb')) return
  try {
    const { scene: root } = await new GLTFLoader().loadAsync(a.path)
    if (current !== serial) return
    renderer ??= createRenderer({ antialias: true })
    const r = renderer
    await initWebGPU(r)
    if (current !== serial) return
    r.setPixelRatio(Math.min(2, devicePixelRatio))
    stage.replaceChildren(r.domElement)
    const scene = new T.Scene()
    scene.background = new T.Color(a.id === 'P000023' ? 0x293643 : 0xc9d4de)
    const bounds = new T.Box3().setFromObject(root),
      sz = bounds.getSize(new T.Vector3()),
      rad = sz.length() * 0.5
    const center = bounds.getCenter(new T.Vector3()),
      group = new T.Group()
    group.add(root)
    group.position.copy(center).negate()
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.001, rad * 20)
    const light = new T.DirectionalLight(0xfff3df, 2.25)
    light.position.set(3, 6, 4)
    scene.add(group, new T.HemisphereLight(0xeaf5ff, 0xd1c0ac, 1.85), light)
    const controls = new OrbitControls(cam, r.domElement)
    controls.enablePan = false
    const render = () => r.render(scene, cam)
    const resize = () => {
      const w = stage.clientWidth,
        h = stage.clientHeight
      if (!w || !h) return
      r.setSize(w, h)
      cam.left = -w / 2
      cam.right = w / 2
      cam.top = h / 2
      cam.bottom = -h / 2
      cam.position
        .set(...(['P000022', 'P000023', 'P000024', 'P000025'].includes(a.id) ? [0.04, 0.035, 1] : [0.44, 0.34, 1]))
        .setLength(5 * rad)
      cam.lookAt(0, 0, 0)
      cam.updateMatrixWorld()
      const proj = bounds
        .clone()
        .translate(center.clone().negate())
        .applyMatrix4(cam.matrixWorldInverse)
        .getSize(new T.Vector3())
      cam.zoom = 0.87 * Math.min(w / proj.x, h / proj.y)
      cam.updateProjectionMatrix()
      controls.update()
      render()
    }
    controls.addEventListener('change', render)
    const ro = new ResizeObserver(resize)
    ro.observe(stage)
    const button = (text, fn) => {
      const b = el('button', text)
      b.onclick = fn
      bar.append(b)
    }
    button('視点を戻す', resize)
    if (a.id === 'P000024') {
      const clock = el('input')
      clock.type = 'time'
      clock.value = '10:10'
      clock.setAttribute('aria-label', '時計の時刻')
      clock.oninput = () => {
        if (!clock.value) return
        const t = clock.valueAsNumber / 60000
        for (const [k, n] of [
          ['hour', 720],
          ['minute', 60],
        ])
          root.getObjectByName(k).rotation.z = (-2 * Math.PI * (t % n)) / n
        render()
      }
      bar.append(clock)
      clock.oninput()
    }
    if (['P000025', 'P000010'].includes(a.id)) {
      const opts = a.id === 'P000025' ? ['walk', 'stop'] : ['green', 'amber', 'red']
      const set = (k) => {
        root.traverse((o) => {
          if (o.material && opts.includes(o.material.name))
            o.material.emissive.copy(o.material.color).multiplyScalar(k === o.material.name ? 3 : 0)
        })
        render()
      }
      for (const k of opts)
        button({ walk: '歩行', stop: '停止', green: '青', amber: '黄', red: '赤' }[k], () => set(k))
      button('消灯', () => set(''))
      set(opts[0])
    }
    bar.append(el('small', 'ドラッグで回転、ホイールやピンチで拡大'))
    cleanup = () => {
      ro.disconnect()
      controls.dispose()
      root.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        o.material?.dispose()
      })
      stage.replaceChildren()
    }
    resize()
  } catch (e) {
    if (current !== serial) return
    console.error(e)
    stage.replaceChildren(image(a))
    bar.append(el('small', '3D表示には WebGPU が必要です。静止画を表示しています。'))
  }
}
draw()
