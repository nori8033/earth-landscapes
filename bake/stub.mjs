// Just enough of the browser for main.js to generate a landscape under Node.
// Elements accept anything, drawing calls do nothing, fetch reads local files.
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const root = process.env.BAKE_ROOT || process.cwd()
const noop = () => {}
// A context whose every method returns another context (gradients, paths).
function context() {
  const store = {}
  return new Proxy(store, {
    get: (t, k) => (k in t ? t[k] : (t[k] = () => context())),
    set: (t, k, v) => ((t[k] = v), true),
  })
}
function element(tag = 'div') {
  const node = {
    tagName: tag.toUpperCase(),
    style: new Proxy({ setProperty: noop }, { set: (t, k, v) => ((t[k] = v), true) }),
    dataset: {},
    classList: { toggle: noop, add: noop, remove: noop },
    value: '0',
    checked: true,
    length: 1,
    children: [],
    childNodes: [],
    width: 0,
    height: 0,
    append: noop,
    prepend: noop,
    add: noop,
    replaceChildren: noop,
    setAttribute: noop,
    removeAttribute: noop,
    hasAttribute: () => false,
    addEventListener: noop,
    closest: () => element(),
    getContext: () => context(),
    setPointerCapture: noop,
    offsetWidth: 0,
  }
  node.nextSibling = { textContent: '' }
  node.firstChild = { textContent: '' }
  return node
}
const elements = new Map()
const byId = (id) => elements.get(id) ?? elements.set(id, element()).get(id)
Object.assign(globalThis, {
  window: globalThis,
  self: globalThis,
  innerWidth: 1280,
  innerHeight: 720,
  devicePixelRatio: 1,
  addEventListener: noop,
  requestAnimationFrame: noop,
  setInterval: noop,
  Option: class {
    constructor(label, value) {
      Object.assign(this, { label, value })
    }
  },
  location: { search: '?landscape=' + process.env.BAKE_SITE, href: 'http://bake/' },
  document: {
    documentElement: { dataset: {} },
    baseURI: 'http://bake/',
    title: '',
    hidden: false,
    getElementById: byId,
    querySelector: () => byId('canvas'),
    querySelectorAll: () => [],
    createElement: element,
    addEventListener: noop,
    body: element('body'),
  },
})
globalThis.fetch = async (url) => {
  const path = join(root, decodeURIComponent(String(url).split('?')[0]))
  if (!existsSync(path)) return new Response('', { status: 404 })
  return new Response(readFileSync(path))
}
