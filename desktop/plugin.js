/**
 * selection-to-chat-box - highlight text anywhere in Hermes Desktop, press the
 * middle (wheel) button, and the highlighted text is copied to the clipboard
 * AND dropped into the message box you were about to type in.
 *
 * Catalog build: no app-markup selectors (`[data-slot]`, `[data-*]`), no
 * styling of other plugins' UI, no core overrides - only the plugin SDK plus
 * generic HTML/A11y selectors, which is the surface catalog rule 8 asks for.
 * Desktop-only; no agent tools, hooks, middleware or env vars.
 *
 * Every conversation counts: the core chat, a tiled chat, a bot room, a group
 * room (whose composer is a plain <textarea>, not the core composer bus), the
 * message-edit box. Two doors:
 *   1. an editable element - a DOM insert into the editable under the press, or
 *      the one that had focus last (native value setter + `input` event for
 *      React-controlled <textarea>/<input>; `execCommand('insertText')` for
 *      contentEditable, which emits the trusted beforeinput/input pair an
 *      editor listens to);
 *   2. nothing editable on screen - `host.composer.insertText`, the SDK's
 *      programmatic-draft path for the core composer (`@`-file / `/` tokens
 *      hydrate into chips).
 *
 * How the gesture is taken:
 *  - One capture-phase `mousedown` listener. Middle press only, no modifiers.
 *  - The selection is read BEFORE `preventDefault()`, which then stops
 *    Chromium's middle-click AUTOSCROLL pan - the same trick the app's own tab
 *    strips and session rows use. Without it the wheel click starts a scroll pan
 *    and the rest of the gesture is spent stopping it.
 *  - The press is left alone on links and tab strips (where the middle button
 *    already means "open in a new tab" / "close this tab") and when the
 *    highlight came from an input box itself.
 */

import { haptic, host, writeClipboardText } from '@hermes/plugin-sdk'

const ID = 'selection-to-chat-box'
const SETTINGS_KEY = 'settings'

/** Text highlighted inside one of these belongs to someone else: pasting it
 *  back into the same box would duplicate it. */
const EDITABLE = 'input, textarea, [contenteditable]:not([contenteditable="false"])'

/** Surfaces where the middle button already means something else. Generic HTML
 *  and ARIA only - never the app's own `data-*` markup. */
const SKIP_PRESS = ['a[href]', '[role="tab"]', '[role="tablist"]', 'nav', 'aside'].join(', ')

const DEFAULTS = { enabled: true, mode: 'inline' }

let current = { ...DEFAULTS }

const readSettings = ctx => {
  const saved = ctx.storage.get(SETTINGS_KEY, null)

  current = {
    enabled: typeof saved?.enabled === 'boolean' ? saved.enabled : DEFAULTS.enabled,
    mode: saved?.mode === 'block' ? 'block' : 'inline'
  }

  return current
}

const writeSettings = (ctx, patch) => {
  current = { ...current, ...patch }
  ctx.storage.set(SETTINGS_KEY, current)
}

/** A Selection may hand back a text node; `closest` only exists on elements. */
const asElement = node => (node && node.nodeType === 3 ? node.parentElement : node)

const within = (node, selector) => {
  const el = asElement(node)

  return Boolean(el && typeof el.closest === 'function' && el.closest(selector))
}

/** Selected text, edges trimmed, internal line breaks kept. */
const selectionText = () => {
  const selection = typeof globalThis.getSelection === 'function' ? globalThis.getSelection() : null

  if (!selection || selection.isCollapsed || !selection.rangeCount) {
    return ''
  }

  return String(selection.toString() ?? '')
    .replace(/\r\n/g, '\n')
    .trim()
}

// -- insert doors ----------------------------------------------------------

const NON_TEXT_INPUT = new Set([
  'checkbox',
  'radio',
  'file',
  'range',
  'color',
  'button',
  'submit',
  'reset',
  'image'
])

const isTextControl = el => {
  const tag = el?.tagName?.toUpperCase?.()

  if (tag === 'TEXTAREA') {
    return true
  }

  return tag === 'INPUT' && !NON_TEXT_INPUT.has(String(el.type ?? 'text').toLowerCase())
}

const isEditable = el => Boolean(el) && (isTextControl(el) || el.isContentEditable === true)

/** React tracks a <textarea>'s value through its own descriptor: assigning
 *  `el.value` is seen by the DOM but not by React's state. The prototype setter
 *  plus a bubbling `input` event is the write React cannot miss. */
const setNativeValue = (el, value) => {
  const tag = el?.tagName?.toUpperCase?.()
  const proto =
    tag === 'TEXTAREA'
      ? globalThis.HTMLTextAreaElement?.prototype
      : globalThis.HTMLInputElement?.prototype
  const setter = proto && Object.getOwnPropertyDescriptor(proto, 'value')?.set

  if (setter) {
    setter.call(el, value)
  } else {
    el.value = value
  }

  if (typeof globalThis.Event === 'function') {
    el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
  }
}

const caretAtEnd = el => {
  const selection = globalThis.getSelection?.()
  const range = typeof document.createRange === 'function' ? document.createRange() : null

  if (!selection || !range) {
    return
  }

  range.selectNodeContents(el)
  range.collapse(false)
  selection.removeAllRanges()
  selection.addRange(range)
}

const insertIntoEditable = (el, text) => {
  const block = current.mode === 'block'

  if (typeof el.focus === 'function') {
    el.focus({ preventScroll: true })
  }

  if (isTextControl(el)) {
    const value = String(el.value ?? '')
    const start = typeof el.selectionStart === 'number' ? el.selectionStart : value.length
    const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : value.length
    const before = value.slice(0, start)
    const after = value.slice(end)
    const sep = !before ? '' : /\s$/.test(before) ? '' : block ? '\n\n' : ' '
    const next = `${before}${sep}${text}${after}`

    setNativeValue(el, next)

    const caret = before.length + sep.length + text.length

    if (typeof el.setSelectionRange === 'function') {
      el.setSelectionRange(caret, caret)
    }

    return true
  }

  if (el.isContentEditable !== true || typeof document.execCommand !== 'function') {
    return false
  }

  const selection = globalThis.getSelection?.()

  if (!selection || !selection.rangeCount || !el.contains(selection.anchorNode)) {
    caretAtEnd(el)
  }

  // execCommand fires the trusted beforeinput/input pair the editor listens to,
  // which a hand-written DOM mutation would not.
  return document.execCommand('insertText', false, `${block ? '\n\n' : ''}${text}`) !== false
}

/** The box that had focus last - the one you were about to type in. A hidden
 *  keep-alive tab still holds a mounted composer, so visibility decides. */
let lastEditable = null

const isVisible = el =>
  Boolean(el) &&
  el.isConnected !== false &&
  (typeof el.getClientRects !== 'function' || el.getClientRects().length > 0)

/** The composer that belongs to the text you highlighted: walk up from the
 *  selection and take the first ancestor holding a visible editable. In a bot
 *  room the composer is a sibling of the transcript, so this lands on the ROOM's
 *  own field - not on whatever composer was typed in last, which can be another
 *  keep-alive tab's field and looks exactly like "nothing happened". */
const composerNear = anchor => {
  let el = asElement(anchor)

  while (el && el !== document.documentElement) {
    const found = Array.from(el.querySelectorAll?.(EDITABLE) ?? []).filter(
      candidate => isVisible(candidate) && !candidate.contains?.(anchor)
    )

    if (found.length) {
      return found[found.length - 1]
    }

    el = el.parentElement
  }

  return null
}

const resolveSink = pressTarget => {
  const under = asElement(pressTarget)

  if (isEditable(under)) {
    return under
  }

  const near = composerNear(globalThis.getSelection?.()?.anchorNode ?? null)

  if (near) {
    return near
  }

  return isEditable(lastEditable) && isVisible(lastEditable) ? lastEditable : null
}

const paste = async (text, sink) => {
  // Half the point of the gesture: the passage is wanted again later, in
  // another window. The app's own copy path (IPC first, restores the on-screen
  // selection) - never navigator.clipboard directly. A refusal must not stop
  // the insert.
  try {
    await writeClipboardText(text)
  } catch {
    // Clipboard unavailable: the composer still gets the text.
  }

  let landed = false

  if (sink) {
    try {
      landed = insertIntoEditable(sink, text)
    } catch {
      landed = false
    }
  }

  if (!landed && host.composer?.insertText) {
    try {
      landed = await host.composer.insertText(null, text, { mode: current.mode })
    } catch {
      landed = false
    }

    if (landed) {
      try {
        host.composer.focus?.(null)
      } catch {
        // Focus is a nicety; the text is already in.
      }
    }
  }

  if (!landed) {
    host.notify({
      kind: 'error',
      message: 'Copied to the clipboard (Ctrl+V), but no message box would take the text.'
    })

    return
  }

  haptic('tap')
}

const onFocusIn = event => {
  const el = asElement(event.target)

  if (isEditable(el)) {
    lastEditable = el
  }
}

const onMouseDown = event => {
  if (!current.enabled || event.button !== 1) {
    return
  }

  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
    return
  }

  const text = selectionText()

  if (!text) {
    return
  }

  const selection = globalThis.getSelection?.()

  // Highlights made inside a box would be pasted into themselves.
  if (selection && within(selection.anchorNode, EDITABLE)) {
    return
  }

  const target = asElement(event.target)

  if (within(target, SKIP_PRESS)) {
    return
  }

  const sink = resolveSink(target)

  // Nothing to type into on this screen and no core composer in reach: leave
  // the press native rather than eating it for a message we cannot deliver.
  if (!sink && !host.composer?.insertText) {
    return
  }

  event.preventDefault()

  void paste(text, sink)
}

export default {
  id: ID,
  name: 'Selection to Chat Box (Hermes Desktop)',
  description:
    'Hermes Desktop plugin: reuse what is already in the conversation. Highlight a passage, press the middle mouse button, and it lands in the chat box you were typing in (and on the clipboard) - one gesture instead of drag, Ctrl+C, click, Ctrl+V, so the conversation keeps its rhythm.',
  defaultEnabled: true,
  register(ctx) {
    readSettings(ctx)

    ctx.addEventListener(document, 'mousedown', onMouseDown, true)
    ctx.addEventListener(document, 'focusin', onFocusIn, true)

    ctx.register({
      id: 'toggle',
      area: 'palette',
      data: {
        id: 'selection-to-chat-box.toggle',
        label: 'Middle-click paste: on / off',
        keywords: ['middle', 'click', 'paste', 'selection', 'clipboard'],
        detail: () => (current.enabled ? 'on' : 'off'),
        detailVariant: 'state',
        keepOpen: true,
        run: () => writeSettings(ctx, { enabled: !current.enabled })
      }
    })

    ctx.register({
      id: 'mode',
      area: 'palette',
      data: {
        id: 'selection-to-chat-box.mode',
        label: 'Middle-click paste: same line / new paragraph',
        keywords: ['middle', 'click', 'paste', 'mode', 'paragraph'],
        detail: () => (current.mode === 'inline' ? 'same line' : 'new paragraph'),
        detailVariant: 'state',
        keepOpen: true,
        run: () => writeSettings(ctx, { mode: current.mode === 'inline' ? 'block' : 'inline' })
      }
    })

    ctx.register({
      id: 'paste-now',
      area: 'palette',
      data: {
        id: 'selection-to-chat-box.paste',
        label: 'Paste the current selection into the message box',
        keywords: ['paste', 'selection', 'clipboard'],
        run: () => {
          const text = selectionText()

          if (text) {
            void paste(text, resolveSink(null))
          }
        }
      }
    })
  }
}
