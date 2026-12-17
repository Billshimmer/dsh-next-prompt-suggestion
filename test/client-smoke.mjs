import assert from 'node:assert/strict'

const refs = []
const effects = []
const react = {
  createElement(type, props, ...children) {
    return { type, props: { ...(props ?? {}), children } }
  },
  useRef(initial) {
    const ref = { current: initial }
    refs.push(ref)
    return ref
  },
  useEffect(effect, deps) {
    effects.push({ effect, deps })
    return undefined
  },
}

let loaded
const eventListeners = new Map()
const fetchCalls = []
globalThis.window = {
  __ModuleLoader__: { load(options) { loaded = options } },
  addEventListener(type, listener) {
    const list = eventListeners.get(type) ?? []
    list.push(listener)
    eventListeners.set(type, list)
  },
  removeEventListener(type, listener) {
    const list = eventListeners.get(type) ?? []
    eventListeners.set(type, list.filter((entry) => entry !== listener))
  },
  fetch(url, init) {
    fetchCalls.push({ url, init })
    return Promise.resolve({ ok: true, status: 204 })
  },
}

await import(new URL('../client.js', import.meta.url).href)
assert.equal(loaded.id, 'dsh-next-prompt-suggestion')
const plugin = loaded.factory((name) => {
  assert.equal(name, 'react')
  return react
})
assert.equal(plugin.name, 'next-prompt-suggestion')

let component
plugin.apply({
  slots: {
    inject(name, factory) { assert.equal(name, 'conversation.input.overlay'); factory() },
    register(config, registered) {
      assert.equal(config.name, 'conversation.input.overlay')
      component = registered
      return () => {}
    },
  },
})
const loadedCall = fetchCalls.find(
  (call) => JSON.parse(call.init.body).event === 'client.loaded',
)
assert.ok(loadedCall)
assert.equal(loadedCall.url, '/_next-prompt-suggestion/log')
assert.equal(loadedCall.init.method, 'POST')
assert.equal(loadedCall.init.headers['x-next-prompt-suggestion'], '1')

const suggestion = {
  text: '请补充单元测试。',
  turn: 3,
  createdAt: 1,
  evidence: {
    kind: 'failed-tool',
    label: '上一步失败（bash）：测试未通过',
    sourceSeq: 4,
  },
}
const input = { draft: '', attachmentIds: [], phase: 'plain', claim: undefined, queue: [] }
const session = { running: false, removed: false, subagent: false, pendingSubmissions: [] }

function props(overrides = {}) {
  return {
    sessionId: 'session-test-1',
    useProjection: () => suggestion,
    useInput: (selector) => selector(input),
    useSession: (selector) => selector(session),
    inputActions: { setDraft(text) { globalThis.__draft = text } },
    ...overrides,
  }
}

function textOf(node) {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  return (node.props?.children ?? []).map(textOf).join('')
}

globalThis.document = {
  documentElement: { lang: 'zh-CN' },
  activeElement: { closest() { return globalThis.__editor } },
  visibilityState: 'visible',
  hasFocus() { return true },
}

refs.length = 0
effects.length = 0
const rendered = component(props())
const firstRenderEffects = effects.slice()
assert.equal(rendered.type, 'div')
assert.match(textOf(rendered), /请补充单元测试。/)
assert.match(textOf(rendered), /依据 · 上一步失败（bash）：测试未通过/)
assert.match(textOf(rendered), /Tab 采纳/)
assert.equal(typeof effects[0].effect, 'function')

assert.equal(component(props({ useInput: () => ({ ...input, draft: '已有草稿' }) })), null)
assert.equal(component(props({ useSession: () => ({ ...session, running: true }) })), null)
assert.equal(component(props({ useProjection: () => null })), null)
assert.equal(
  component(props({ useProjection: () => ({ ...suggestion, evidence: undefined }) })),
  null,
)
const contextRendered = component(
  props({
    useProjection: () => ({
      ...suggestion,
      evidence: { kind: 'conversation-context', label: '基于对话上下文', sourceSeq: 5 },
    }),
  }),
)
assert.match(textOf(contextRendered), /参考 · 基于对话上下文/)
assert.doesNotMatch(textOf(contextRendered), /依据 · 基于对话上下文/)

// Simulate React committing the ref and running the keydown effect.
const card = {
  contains() { return true },
  querySelector() { return null },
  getBoundingClientRect() { return { x: 0, y: 0, width: 320, height: 40 } },
}
globalThis.__editor = {}
const root = {
  closest() { return card },
  getBoundingClientRect() { return { x: 14, y: 12, width: 290, height: 24 } },
}
refs[0].current = root
for (const entry of firstRenderEffects) entry.effect()

const keydown = (eventListeners.get('keydown') ?? []).at(-1)
assert.equal(typeof keydown, 'function')
let prevented = false
let stopped = false
keydown({
  key: 'Tab',
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  isComposing: false,
  preventDefault() { prevented = true },
  stopPropagation() { stopped = true },
  stopImmediatePropagation() {},
})
assert.equal(globalThis.__draft, suggestion.text)
assert.equal(prevented, true)
assert.equal(stopped, true)

const diagnosticEvents = fetchCalls.map((call) => JSON.parse(call.init.body).event)
assert.ok(diagnosticEvents.includes('view.state'))
assert.ok(diagnosticEvents.includes('overlay.mounted'))
assert.ok(diagnosticEvents.includes('view.dom'))
assert.ok(diagnosticEvents.includes('tab.accept'))
assert.ok(diagnosticEvents.includes('session.ensure'))

const viewStateCall = fetchCalls
  .map((call) => JSON.parse(call.init.body))
  .find((entry) => entry.event === 'view.state')
assert.equal(viewStateCall.details.sessionId, 'session-test-1')
const ensureCall = fetchCalls
  .map((call) => JSON.parse(call.init.body))
  .find((entry) => entry.event === 'session.ensure')
assert.equal(ensureCall.details.sessionId, 'session-test-1')

// Modified Tab is not consumed.
globalThis.__draft = undefined
prevented = false
keydown({
  key: 'Tab',
  shiftKey: true,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  isComposing: false,
  preventDefault() { prevented = true },
  stopPropagation() {},
  stopImmediatePropagation() {},
})
assert.equal(globalThis.__draft, undefined)
assert.equal(prevented, false)

console.log('CLIENT_SMOKE_OK')
