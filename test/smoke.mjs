import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildSessionHeader, checkSessionLog, deriveEventMessage } from '@deepseek-ai/dsh-session'
import { Session } from '@deepseek-ai/dsh-session-store'
import { ArraySessionData } from '@deepseek-ai/dsh-session-data'
import {
  createAssistantMessage,
  createToolResultMessage,
  createUserMessage,
} from '@deepseek-ai/dsh-llm'
import * as plugin from '../index.js'

assert.equal(plugin.DEFAULTS.debug, false, 'diagnostics must be opt-in')

const tempHome = mkdtempSync(join(tmpdir(), 'nps-smoke-'))
process.env.DSH_HOME = tempHome
const diagnosticLogPath = join(tempHome, 'logs', 'next-prompt-suggestion.log')

const definitions = new Map()
const listeners = new Map()
const disposers = []
const prepareCalls = []
const liveSessions = new Map()
let responseText = 'ANCHOR: E1\nPROMPT: 修复失败的测试并重新运行。'
let clientLogHandler

const ctx = {
  logger: { warn(...args) { console.warn('[warn]', ...args) } },
  sessions: {
    get(sessionId) {
      return liveSessions.get(sessionId)
    },
  },
  webServer: {
    register(route) {
      assert.equal(route.path, '/_next-prompt-suggestion/log')
      assert.equal(route.kind, 'exact')
      assert.equal(route.auth, 'anonymous')
      clientLogHandler = route.handler
      return () => {}
    },
  },
  effect(fn) {
    const dispose = fn()
    if (typeof dispose === 'function') disposers.push(dispose)
  },
  on(name, listener) {
    const list = listeners.get(name) ?? []
    list.push(listener)
    listeners.set(name, list)
    return () => {}
  },
  llm: {
    async prepareCall(config, signal) {
      prepareCalls.push({ config, signal })
      return {
        config: { ...config },
        async *stream(options) {
          prepareCalls.push({ options, signal })
          yield { type: 'block-start', index: 0, blockType: 'text' }
          yield { type: 'text-delta', index: 0, text: responseText }
          yield { type: 'finish', reason: { kind: 'stop' } }
        },
      }
    },
  },
}
ctx.sessionProjections = {
  async register(definition) {
    definitions.set(definition.key, definition)
    return () => {}
  },
}

await plugin.apply(ctx, { debug: true, delayMs: 0, timeoutMs: 2000 })
const definition = definitions.get('nextPromptSuggestion')
assert.equal(definition.stateVersion, 2)
assert.deepEqual(definition.init(), { turn: 0, value: null })
assert.equal(definition.wire.view(definition.init()), null)

const header = buildSessionHeader('smoke-session', { cwd: process.cwd() })
const log = checkSessionLog(header.id, header, undefined, 0, 'create')
const session = Session.fromData(new ArraySessionData(log, {}), { mode: 'create', projections: [] })
liveSessions.set(session.id, session)
session.requestHeader = () => ({
  config: { provider: 'fake-provider', model: 'fake-model', reasoningEffort: 'low' },
})

function emit(event) {
  for (const listener of listeners.get('session/event') ?? []) listener(session, event)
}

function appendAndEmit(type, data, options) {
  const event = session.append(type, data, options)
  emit(event)
  return event
}

function replayProjection() {
  let state = definition.init(header, 0)
  for (const event of session.snapshotEvents()) state = definition.apply(state, event)
  return state
}

function recordsForTurn(turn) {
  return session.snapshotEvents().filter(
    (event) =>
      event.type === 'plugin:next-prompt-suggestion/update' && event.data.turn === turn,
  )
}

function startTurn(turn, text) {
  appendAndEmit('turn/start', { turn })
  appendAndEmit(
    'user/message',
    createUserMessage({ content: [{ type: 'text', text }], source: { kind: 'user' } }),
    { surfaceOp: 'append' },
  )
}

function endTurn(turn) {
  return appendAndEmit('turn/end', { turn, reason: { kind: 'completed' } })
}

function addAssistant(turn, text, step = 1) {
  return appendAndEmit(
    'assistant/message',
    {
      turn,
      step,
      message: createAssistantMessage({
        content: [{ type: 'text', text }],
        source: { provider: 'fake-provider', model: 'fake-model' },
      }),
      stream: [],
    },
    { surfaceOp: 'append' },
  )
}

function addToolCall(turn, callId, name = 'bash', step = 1) {
  return appendAndEmit('tool/call', { turn, step, callId, name, arguments: '{}' })
}

function addToolResult(turn, callId, text, isError, step = 1) {
  return appendAndEmit(
    'tool/result',
    {
      turn,
      step,
      message: createToolResultMessage({
        callId,
        content: [{ type: 'text', text }],
        isError,
      }),
    },
    { surfaceOp: 'append' },
  )
}

function addTodo(turn, todos) {
  return appendAndEmit('todo/write', { turn, todos })
}

async function waitFor(predicate, timeout = 2000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (predicate()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error('timed out')
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function readDiagnosticLog() {
  try {
    return readFileSync(diagnosticLogPath, 'utf8')
  } catch {
    return ''
  }
}

// A record without evidence must be ignored by the projection.
const initial = definition.init(header, 0)
const legacyState = definition.apply(initial, {
  type: 'plugin:next-prompt-suggestion/update',
  seq: 1,
  time: 0,
  data: { text: '旧的没有依据的建议', turn: 1, createdAt: 1 },
})
assert.deepEqual(legacyState, initial)

const userMessage = createUserMessage({
  content: [{ type: 'text', text: '请给这个插件写一个 README。' }],
  source: { kind: 'user' },
})
assert.equal(deriveEventMessage({ type: 'user/message', data: userMessage }).role, 'user')
assert.equal(deriveEventMessage({ type: 'turn/start', data: { turn: 1 } }), null)

// 1. An unresolved failed tool result is an evidence anchor.
startTurn(1, '修复这个失败的测试。')
addAssistant(1, '我先跑一遍验证，看看哪里失败。')
addToolCall(1, 'call-1-1')
const failedResult = addToolResult(
  1,
  'call-1-1',
  'AssertionError: expected true to equal false',
  true,
)
endTurn(1)

await waitFor(() => recordsForTurn(1).length === 1)
const record1 = recordsForTurn(1)[0]
assert.equal(record1.ignorable, true)
assert.equal(record1.data.turn, 1)
assert.equal(record1.data.text, '修复失败的测试并重新运行。')
assert.equal(record1.data.evidence.kind, 'failed-tool')
assert.equal(record1.data.evidence.sourceSeq, failedResult.seq)
assert.match(record1.data.evidence.label, /上一步失败（bash）：AssertionError/)

const state1 = replayProjection()
const view1 = definition.wire.view(state1)
assert.equal(view1.text, record1.data.text)
assert.equal(view1.turn, 1)
assert.equal(view1.createdAt, record1.data.createdAt)
assert.equal(view1.evidence.kind, 'failed-tool')
assert.equal(prepareCalls.length, 2)
assert.equal(prepareCalls[0].config.maxTokens, 1024)
assert.equal(prepareCalls[1].options.sessionId, session.id)
assert.equal(prepareCalls[1].options.purpose, 'next-prompt-suggestion')
const firstPrompt = prepareCalls[1].options.messages[0].content[0].text
assert.match(firstPrompt, /ANCHOR: E1/)
assert.match(firstPrompt, /AssertionError: expected true to equal false/)
assert.match(prepareCalls[1].options.system, /ANCHOR:/)

// 2. A completed turn with no qualifying anchor falls back to conversation context.
const callsBeforeTurn2 = prepareCalls.length
responseText = '整理一下今天的工作记录。'
startTurn(2, '帮我记一下今天的工作。')
addAssistant(2, '已经记下了，没有其他需要补充的。')
const turn2End = endTurn(2)
await waitFor(() => recordsForTurn(2).length === 1)
assert.equal(prepareCalls.length, callsBeforeTurn2 + 2)
const record2 = recordsForTurn(2)[0]
assert.equal(record2.data.text, '整理一下今天的工作记录。')
assert.equal(record2.data.evidence.kind, 'conversation-context')
assert.equal(record2.data.evidence.label, '基于对话上下文')
assert.equal(record2.data.evidence.sourceSeq, turn2End.seq)
const turn2Call = prepareCalls[callsBeforeTurn2 + 1]
assert.match(turn2Call.options.messages[0].content[0].text, /没有命中失败工具/)
assert.match(turn2Call.options.system, /只依据对话上下文/)
assert.doesNotMatch(turn2Call.options.system, /ANCHOR:/)

// 3. A later successful use of the same tool resolves the earlier failure.
const callsBeforeTurn3 = prepareCalls.length
responseText = '检查通过后继续下一步。'
startTurn(3, '再检查一次。')
addToolCall(3, 'call-3-1')
addToolResult(3, 'call-3-1', 'first attempt failed', true)
addToolCall(3, 'call-3-2')
addToolResult(3, 'call-3-2', 'ok', false)
endTurn(3)
await waitFor(() => recordsForTurn(3).length === 1)
assert.equal(prepareCalls.length, callsBeforeTurn3 + 2)
const record3 = recordsForTurn(3)[0]
assert.equal(record3.data.evidence.kind, 'conversation-context')
assert.doesNotMatch(prepareCalls[callsBeforeTurn3 + 1].options.messages[0].content[0].text, /ANCHOR: E1/)

// 4. An unfinished todo is evidence, but an invalid anchor is rejected.
const callsBeforeTurn4 = prepareCalls.length
const logBeforeTurn4 = readDiagnosticLog().length
startTurn(4, '继续收尾。')
addTodo(4, [
  { content: '补充证据测试', status: 'pending' },
  { content: '更新 README', status: 'in_progress' },
])
responseText = 'ANCHOR: E2\nPROMPT: 请继续更新 README。'
endTurn(4)
await waitFor(() => {
  const current = readDiagnosticLog()
  return current.slice(logBeforeTurn4).includes('"stage":"suggestion.evidence.invalid"')
})
assert.equal(prepareCalls.length, callsBeforeTurn4 + 2)
assert.equal(recordsForTurn(4).length, 0)
assert.equal(definition.wire.view(replayProjection()), null)
assert.match(readDiagnosticLog(), /"reason":"anchor-mismatch"/)

// 5. A valid anchored response for an unfinished todo gets stored. The todo
// outranks the trailing assistant question.
responseText = 'ANCHOR: E1\nPROMPT: 请完成 README 的更新。'
startTurn(5, '现在先把剩下的工作做完。')
const todo5 = addTodo(5, [
  { content: '补充证据测试', status: 'pending' },
  { content: '更新 README', status: 'in_progress' },
])
addAssistant(5, '初版已经准备好。你想让我先做哪一项？')
endTurn(5)
await waitFor(() => recordsForTurn(5).length === 1)
const record5 = recordsForTurn(5)[0]
assert.equal(record5.data.evidence.kind, 'unfinished-todo')
assert.equal(record5.data.evidence.sourceSeq, todo5.seq)
assert.match(record5.data.evidence.label, /待办未完成：更新 README/)

// 6. An explicit assistant question is the lowest-priority fallback anchor.
startTurn(6, '先看看现在的方案。')
addTodo(6, [
  { content: '补充证据测试', status: 'completed' },
  { content: '更新 README', status: 'completed' },
])
const question6 = addAssistant(6, '初版已经整理好了。接下来你想让我先补哪一项？')
endTurn(6)
await waitFor(() => recordsForTurn(6).length === 1)
const record6 = recordsForTurn(6)[0]
assert.equal(record6.data.evidence.kind, 'assistant-question')
assert.equal(record6.data.evidence.sourceSeq, question6.seq)
assert.match(record6.data.evidence.label, /助手在等你确认：.*你想让我先补哪一项？/)

// 7. Aborted turns still do not schedule a suggestion.
const callsBeforeTurn7 = prepareCalls.length
startTurn(7, '这一步先取消。')
appendAndEmit('turn/end', { turn: 7, reason: { kind: 'aborted', reason: { kind: 'user' } } })
await sleep(40)
assert.equal(prepareCalls.length, callsBeforeTurn7)
assert.equal(recordsForTurn(7).length, 0)

// 8. Backfill after session/end-seed works and repeats are skipped.
session.append('turn/start', { turn: 8 })
session.append(
  'user/message',
  createUserMessage({
    content: [{ type: 'text', text: '把旧会话的补生成也补上。' }],
    source: { kind: 'user' },
  }),
  { surfaceOp: 'append' },
)
session.append('tool/call', {
  turn: 8,
  step: 1,
  callId: 'call-8-1',
  name: 'bash',
  arguments: '{}',
})
session.append(
  'tool/result',
  {
    turn: 8,
    step: 1,
    message: createToolResultMessage({
      callId: 'call-8-1',
      content: [{ type: 'text', text: 'old failure' }],
      isError: true,
    }),
  },
  { surfaceOp: 'append' },
)
session.append('turn/end', { turn: 8, reason: { kind: 'completed' } })
const callsBeforeTurn8 = prepareCalls.length
appendAndEmit('session/end-seed', {})
await waitFor(() => recordsForTurn(8).length === 1)
assert.equal(prepareCalls.length, callsBeforeTurn8 + 2)
assert.equal(recordsForTurn(8)[0].data.evidence.kind, 'failed-tool')

appendAndEmit('session/end-seed', {})
await sleep(40)
assert.equal(prepareCalls.length, callsBeforeTurn8 + 2)
assert.equal(recordsForTurn(8).length, 1)

function makeClientLogRequest(event, details) {
  return {
    method: 'POST',
    headers: { 'x-next-prompt-suggestion': '1' },
    async *[Symbol.asyncIterator]() {
      yield Buffer.from(JSON.stringify({
        t: '2026-12-17T08:00:00.000Z',
        event,
        level: 'info',
        details,
        href: 'http://127.0.0.1:54882/',
      }))
    },
  }
}

function makeClientLogResponse() {
  return {
    headersSent: false,
    ended: false,
    setHeader() {},
    writeHead(status) {
      this.status = status
      this.headersSent = true
    },
    end() {
      this.ended = true
    },
  }
}

// 9. Switching to a live session without session/end-seed is covered by the
// client "session.ensure" signal, again exactly once.
session.append('turn/start', { turn: 9 })
session.append(
  'user/message',
  createUserMessage({
    content: [{ type: 'text', text: '从客户端确认打开这个旧会话。' }],
    source: { kind: 'user' },
  }),
  { surfaceOp: 'append' },
)
session.append('tool/call', {
  turn: 9,
  step: 1,
  callId: 'call-9-1',
  name: 'bash',
  arguments: '{}',
})
session.append(
  'tool/result',
  {
    turn: 9,
    step: 1,
    message: createToolResultMessage({
      callId: 'call-9-1',
      content: [{ type: 'text', text: 'another failure' }],
      isError: true,
    }),
  },
  { surfaceOp: 'append' },
)
session.append('turn/end', { turn: 9, reason: { kind: 'completed' } })

const callsBeforeTurn9 = prepareCalls.length
const ensureResponse = makeClientLogResponse()
await clientLogHandler(
  makeClientLogRequest('session.ensure', { sessionId: session.id, reason: 'session-view' }),
  ensureResponse,
)
assert.equal(ensureResponse.status, 204)
assert.equal(ensureResponse.ended, true)
await waitFor(() => recordsForTurn(9).length === 1)
assert.equal(prepareCalls.length, callsBeforeTurn9 + 2)

const duplicateEnsureResponse = makeClientLogResponse()
await clientLogHandler(
  makeClientLogRequest('session.ensure', { sessionId: session.id, reason: 'composer-focus' }),
  duplicateEnsureResponse,
)
await sleep(40)
assert.equal(prepareCalls.length, callsBeforeTurn9 + 2)
assert.equal(recordsForTurn(9).length, 1)

const missingEnsureResponse = makeClientLogResponse()
await clientLogHandler(
  makeClientLogRequest('session.ensure', { sessionId: 'missing-session', reason: 'session-view' }),
  missingEnsureResponse,
)
assert.equal(missingEnsureResponse.status, 204)
assert.equal(prepareCalls.length, callsBeforeTurn9 + 2)

// 10. An unfinished tail turn is not backfilled even if an older turn completed.
session.append('turn/start', { turn: 10 })
const callsBeforeTurn10 = prepareCalls.length
appendAndEmit('session/end-seed', {})
await sleep(40)
assert.equal(prepareCalls.length, callsBeforeTurn10)
session.append('turn/end', { turn: 10, reason: { kind: 'aborted', reason: { kind: 'user' } } })

// Diagnostics from both host and client are written to the same log.
let clientLogStatus = 0
const clientLogResponse = {
  headersSent: false,
  ended: false,
  setHeader() {},
  writeHead(status) {
    clientLogStatus = status
    this.headersSent = true
  },
  end() {
    this.ended = true
  },
}
const clientLogRequest = {
  method: 'POST',
  headers: { 'x-next-prompt-suggestion': '1' },
  async *[Symbol.asyncIterator]() {
    yield Buffer.from(JSON.stringify({
      t: '2026-12-17T08:00:00.000Z',
      event: 'view.state',
      level: 'info',
      details: { canShow: false, failedConditions: ['no-suggestion-projection'] },
      href: 'http://127.0.0.1:54882/',
    }))
  },
}
await clientLogHandler(clientLogRequest, clientLogResponse)
assert.equal(clientLogStatus, 204)
assert.equal(clientLogResponse.ended, true)

const diagnosticLog = readFileSync(diagnosticLogPath, 'utf8')
for (const stage of [
  'host.activate',
  'projection.registered',
  'diagnostics.route.registered',
  'event.turn.end',
  'schedule',
  'timer.fired',
  'generate.start',
  'evidence.found',
  'generate.transcript',
  'generate.route',
  'llm.prepare.start',
  'llm.prepare.ready',
  'llm.stream.start',
  'llm.stream.end',
  'evidence.none',
  'evidence.fallback',
  'suggestion.evidence.invalid',
  'evidence.validated',
  'suggestion.ready',
  'record.appended',
  'projection.record.applied',
  'projection.clear',
  'generate.end',
  'session.end-seed',
  'restore.schedule',
  'restore.skipped',
  'ensure.request',
  'client.view.state',
]) {
  assert.match(diagnosticLog, new RegExp(`"stage":"${stage.replaceAll('.', '\\.')}"`))
}
assert.match(diagnosticLog, /"source":"client\.ensure"/)
assert.match(diagnosticLog, /"kind":"failed-tool"/)
assert.match(diagnosticLog, /"kind":"unfinished-todo"/)
assert.match(diagnosticLog, /"kind":"assistant-question"/)
assert.match(diagnosticLog, /"kind":"conversation-context"/)

for (const dispose of disposers) dispose()
rmSync(tempHome, { recursive: true, force: true })
console.log('SMOKE_OK')
