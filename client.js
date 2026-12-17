(function () {
  window.__ModuleLoader__.load({
    id: 'dsh-next-prompt-suggestion',
    factory: function (require) {
      var React = require('react')
      var h = React.createElement

      var DIAG_ENDPOINT = '/_next-prompt-suggestion/log'
      var diagFetchWarned = false

      function preview(value, limit) {
        var text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim()
        return text.length > limit ? text.slice(0, limit) + '…' : text
      }

      function describeElement(element) {
        if (!element || !element.tagName) return null
        return {
          tag: element.tagName.toLowerCase(),
          role: element.getAttribute ? element.getAttribute('role') : null,
          contentEditable: element.getAttribute ? element.getAttribute('contenteditable') : null,
          insideComposer: Boolean(
            element.closest && element.closest('[data-composer-card]'),
          ),
        }
      }

      function diag(event, details, level) {
        var entry = {
          t: new Date().toISOString(),
          event: event,
          level: level === 'warn' ? 'warn' : 'info',
          details: details && typeof details === 'object' ? details : { value: details },
          href: typeof location !== 'undefined' ? location.href : '',
        }
        try {
          if (entry.level === 'warn') {
            console.warn('[next-prompt-suggestion] ' + event, entry.details)
          }
        } catch {
          // Console output is only a convenience.
        }
        try {
          if (typeof window.fetch !== 'function') return
          window
            .fetch(DIAG_ENDPOINT, {
              method: 'POST',
              headers: {
                'content-type': 'text/plain;charset=UTF-8',
                'x-next-prompt-suggestion': '1',
              },
              body: JSON.stringify(entry),
              keepalive: true,
            })
            .then(function (response) {
              if (!response.ok && !diagFetchWarned) {
                diagFetchWarned = true
                console.warn(
                  '[next-prompt-suggestion] diagnostic endpoint returned ' + response.status,
                )
              }
            })
            .catch(function (error) {
              if (!diagFetchWarned) {
                diagFetchWarned = true
                console.warn('[next-prompt-suggestion] diagnostic request failed', error)
              }
            })
        } catch (error) {
          if (!diagFetchWarned) {
            diagFetchWarned = true
            console.warn('[next-prompt-suggestion] diagnostic request failed', error)
          }
        }
      }

      function SuggestionOverlay(props) {
        var suggestion = props.useProjection('nextPromptSuggestion')
        var input = props.useInput(function (state) { return state })
        var session = props.useSession(function (state) { return state })
        var inputActions = props.inputActions
        var rootRef = React.useRef(null)
        var stateRef = React.useRef(null)
        var lastStateSignatureRef = React.useRef('')
        var sessionIdRef = React.useRef('')
        var ensureStateRef = React.useRef({ sessionId: '', at: 0 })

        var text = suggestion && typeof suggestion.text === 'string' ? suggestion.text.trim() : ''
        var evidence = suggestion && suggestion.evidence && typeof suggestion.evidence.label === 'string'
          ? suggestion.evidence.label.trim()
          : ''
        var sessionId = typeof props.sessionId === 'string' ? props.sessionId : ''
        sessionIdRef.current = sessionId
        var draft = input && typeof input.draft === 'string' ? input.draft : null
        var attachmentCount = input && input.attachmentIds ? input.attachmentIds.length : -1
        var queueLength = input && input.queue ? input.queue.length : -1
        var pendingSubmissionCount = session && session.pendingSubmissions
          ? session.pendingSubmissions.length
          : 0
        var failedConditions = []
        if (!text) {
          failedConditions.push(suggestion == null ? 'no-suggestion-projection' : 'suggestion-text-empty')
        }
        if (!evidence) failedConditions.push('evidence-missing')
        if (!input) {
          failedConditions.push('input-state-missing')
        } else {
          if (draft !== '') failedConditions.push('draft-not-empty')
          if (attachmentCount !== 0) failedConditions.push('attachments-present')
          if (input.phase !== 'plain') failedConditions.push('phase-not-plain')
          if (input.claim) failedConditions.push('claim-present')
          if (queueLength !== 0) failedConditions.push('queue-not-empty')
        }
        if (!session) {
          failedConditions.push('session-state-missing')
        } else {
          if (session.running) failedConditions.push('session-running')
          if (session.removed) failedConditions.push('session-removed')
          if (session.subagent) failedConditions.push('session-subagent')
          if (pendingSubmissionCount > 0) failedConditions.push('pending-submissions')
        }
        var canShow = failedConditions.length === 0
        var stateDiagnostic = {
          sessionId: sessionId,
          canShow: canShow,
          failedConditions: failedConditions,
          suggestionPresent: suggestion != null,
          suggestionTurn: suggestion && typeof suggestion.turn === 'number' ? suggestion.turn : null,
          suggestionTextChars: text.length,
          suggestionPreview: text ? preview(text, 120) : '',
          evidenceKind: suggestion && suggestion.evidence ? suggestion.evidence.kind : null,
          evidenceLabel: evidence,
          draftChars: draft === null ? null : draft.length,
          attachmentCount: attachmentCount,
          phase: input && input.phase != null ? String(input.phase) : null,
          claimPresent: Boolean(input && input.claim),
          queueLength: queueLength,
          sessionRunning: session ? Boolean(session.running) : null,
          sessionRemoved: session ? Boolean(session.removed) : null,
          sessionSubagent: session ? Boolean(session.subagent) : null,
          pendingSubmissionCount: pendingSubmissionCount,
          activeElement: typeof document !== 'undefined' ? describeElement(document.activeElement) : null,
          visibility: typeof document !== 'undefined' ? document.visibilityState : null,
          hasFocus: typeof document !== 'undefined' && typeof document.hasFocus === 'function'
            ? document.hasFocus()
            : null,
        }
        stateRef.current = stateDiagnostic
        var stateSignature = JSON.stringify(stateDiagnostic)

        function signalEnsure(reason) {
          var sid = sessionIdRef.current
          if (!sid) return
          var now = Date.now()
          var last = ensureStateRef.current
          if (last.sessionId === sid && now - last.at < 1500) return
          ensureStateRef.current = { sessionId: sid, at: now }
          diag('session.ensure', { sessionId: sid, reason: reason })
        }

        React.useEffect(function () {
          if (lastStateSignatureRef.current === stateSignature) return
          lastStateSignatureRef.current = stateSignature
          diag('view.state', stateDiagnostic)
        }, [stateSignature])

        React.useEffect(function () {
          diag('overlay.mounted', {})
          return function () {
            diag('overlay.unmounted', {})
          }
        }, [])

        React.useEffect(function () {
          // A normal session switch does not necessarily emit session/end-seed.
          // Tell the host which session view is now active so it can backfill
          // once from the session log without waiting for an unrelated event.
          signalEnsure('session-view')
        }, [props.sessionId])

        React.useEffect(function () {
          function reportFocus(event) {
            var target = event && event.target
            if (!target || !target.closest || !target.closest('[data-composer-card]')) return
            var state = stateRef.current || {}
            diag('focus.in.composer', {
              sessionId: state.sessionId || sessionIdRef.current,
              active: describeElement(target),
              overlayMounted: Boolean(rootRef.current),
              canShow: Boolean(state.canShow),
              failedConditions: state.failedConditions || [],
              suggestionTextChars: state.suggestionTextChars,
            })
            if (!state.suggestionPresent) signalEnsure('composer-focus')
          }

          window.addEventListener('focusin', reportFocus, true)
          if (document.activeElement && document.activeElement.closest &&
              document.activeElement.closest('[data-composer-card]')) {
            reportFocus({ target: document.activeElement })
          }
          return function () {
            window.removeEventListener('focusin', reportFocus, true)
          }
        }, [])

        React.useEffect(function () {
          if (!canShow) return
          var root = rootRef.current
          if (!root) {
            diag('view.dom', { mounted: false, canShow: true })
            return
          }
          var card = root.closest ? root.closest('[data-composer-card]') : null
          var rect = root.getBoundingClientRect ? root.getBoundingClientRect() : null
          var cardRect = card && card.getBoundingClientRect ? card.getBoundingClientRect() : null
          var style = typeof window.getComputedStyle === 'function'
            ? window.getComputedStyle(root)
            : null
          var placeholder = card && card.querySelector ? card.querySelector('.placeholder') : null
          var placeholderStyle = placeholder && typeof window.getComputedStyle === 'function'
            ? window.getComputedStyle(placeholder)
            : null
          diag('view.dom', {
            mounted: true,
            cardFound: Boolean(card),
            rootRect: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
            cardRect: cardRect
              ? { x: cardRect.x, y: cardRect.y, width: cardRect.width, height: cardRect.height }
              : null,
            display: style ? style.display : null,
            visibility: style ? style.visibility : null,
            opacity: style ? style.opacity : null,
            backgroundColor: style ? style.backgroundColor : null,
            rootColor: style ? style.color : null,
            placeholderFound: Boolean(placeholder),
            placeholderDisplay: placeholderStyle ? placeholderStyle.display : null,
            placeholderVisibility: placeholderStyle ? placeholderStyle.visibility : null,
            placeholderColor: placeholderStyle ? placeholderStyle.color : null,
          })
        }, [canShow, text])

        React.useEffect(function () {
          if (!canShow) return undefined
          var root = rootRef.current
          if (!root) return undefined

          function onKeyDown(event) {
            if (event.key !== 'Tab') return
            if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return
            if (event.isComposing) return

            var card = root.closest('[data-composer-card]')
            var active = document.activeElement
            if (!card || !active || !card.contains(active)) return
            var editor = active.closest('[contenteditable="true"], [contenteditable=""], [role="textbox"]')
            if (!editor || !card.contains(editor)) return
            if (!inputActions || typeof inputActions.setDraft !== 'function') return

            event.preventDefault()
            event.stopPropagation()
            event.stopImmediatePropagation()
            diag('tab.accept', {
              suggestionTextChars: text.length,
              suggestionPreview: preview(text, 120),
            })
            inputActions.setDraft(text)
          }

          window.addEventListener('keydown', onKeyDown, true)
          return function () {
            window.removeEventListener('keydown', onKeyDown, true)
          }
        }, [canShow, text, inputActions])

        if (!canShow) return null

        var locale = document.documentElement.lang || navigator.language || ''
        var isChinese = /^zh/i.test(locale)
        var evidenceKind = suggestion.evidence.kind
        var evidencePrefix = evidenceKind === 'conversation-context' ? '参考' : '依据'

        return h(
          'div',
          {
            ref: rootRef,
            role: 'status',
            'aria-live': 'polite',
            'aria-label': evidencePrefix + '：' + evidence + '。' + text + '。' + (isChinese ? '按 Tab 采纳' : 'Press Tab to use'),
            'data-next-prompt-suggestion': '',
            style: {
              position: 'absolute',
              top: 12,
              left: 14,
              right: 12,
              zIndex: 2,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              height: 'calc(24px + var(--dsh-content-font-delta, 0px))',
              background: 'var(--dsw-specific-input-major)',
              color: 'var(--dsw-alias-label-caption)',
              font: 'inherit',
              lineHeight: 'inherit',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              userSelect: 'none',
            },
          },
          h(
            'span',
            {
              'data-next-prompt-evidence': suggestion.evidence.kind,
              style: {
                flexShrink: 1,
                minWidth: 0,
                maxWidth: '34%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                padding: '0 6px',
                border: '1px solid var(--dsw-alias-border-l2)',
                borderRadius: 5,
                background: 'var(--dsw-alias-interactive-bg-hover)',
                color: 'var(--dsw-alias-label-tertiary)',
                fontSize: 11,
                lineHeight: '20px',
              },
            },
            evidencePrefix + ' · ' + evidence,
          ),
          h(
            'span',
            {
              style: {
                flex: '1 1 auto',
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              },
            },
            text,
          ),
          h(
            'span',
            {
              'aria-hidden': 'true',
              style: {
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                height: 20,
                padding: '0 6px',
                border: '1px solid var(--dsw-alias-border-l2)',
                borderRadius: 5,
                background: 'var(--dsw-alias-interactive-bg-hover)',
                color: 'var(--dsw-alias-label-tertiary)',
                fontSize: 11,
                lineHeight: '20px',
              },
            },
            isChinese ? 'Tab 采纳' : 'Tab to use',
          ),
        )
      }

      return {
        name: 'next-prompt-suggestion',
        inject: ['slots'],
        apply: function (ctx) {
          diag('client.loaded', {})
          ctx.slots.inject('conversation.input.overlay', function () {
            return ctx.slots.register(
              {
                name: 'conversation.input.overlay',
                id: 'next-prompt-suggestion',
                order: 100,
              },
              SuggestionOverlay,
            )
          })
        },
      }
    },
  })
})()
