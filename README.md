# Hermes Desktop: Selection to Chat Box

**A plugin for Hermes Agent for Desktop (the Hermes Desktop app).** Highlight text in
any conversation, press the middle mouse button, and the passage is copied to the
system clipboard and dropped into the chat box you were about to type in.

- App: **Hermes Agent for Desktop** (Hermes Desktop, Windows / macOS / Linux)
- Kind: desktop-only plugin (`desktop/plugin.js`) - no agent half, no Python, no env vars
- Works in: the main chat, tiled chats, bot rooms, group rooms, and the message-edit box

---

## How to use it

![Three steps: select text, press the middle mouse button, the passage lands in the chat box](how-to-use.gif)

1. **Select** the passage you want to reuse - drag over it, or double-click a word.
2. **Press the middle mouse button** (the wheel) once, anywhere over the selection.
3. **It lands in the chat box** - the box that says *Ask Hermes anything* - at the
   caret, and the same passage is on the system clipboard, ready for any other app.

Nothing to learn: no shortcut to remember, no menu to open, no text to re-type.

The point is **rhythm**. Following up on something you can already see on screen should
not cost a trip through a copy-paste detour - a drag, a Ctrl+C, a click, a Ctrl+V. One
gesture, and the conversation keeps moving. It works in the main chat, a tiled chat, a
bot room, a group room and the message-edit box.

### Demo in your language

The animation is bilingual: English headline (left) and a local-language subtitle
under it. Same walkthrough with other subtitles:

| Language | File |
| --- | --- |
| English | [how-to-use.en.gif](how-to-use.en.gif) |
| Chinese (Traditional) | [how-to-use.gif](how-to-use.gif) |
| Chinese (Simplified) | [how-to-use.zh-Hans.gif](how-to-use.zh-Hans.gif) |
| Japanese | [how-to-use.ja.gif](how-to-use.ja.gif) |
| Spanish | [how-to-use.es.gif](how-to-use.es.gif) |
| French | [how-to-use.fr.gif](how-to-use.fr.gif) |
| German | [how-to-use.de.gif](how-to-use.de.gif) |

## Why you want it

A conversation is full of things you will want to ask about again: a code sample the
agent just wrote, an error message it quoted, a paragraph of explanation, a number it
worked out. Retyping any of that is slow and error-prone - especially when the passage
is long, and especially in a second language.

Middle-click turns "quote that back to me" into one gesture:

- **Ask a follow-up about one specific line.** Highlight it, middle-click, then type
  "why does this line do X?" - no hand-copying, no half-remembered paraphrase.
- **Send a snippet straight back.** The code you just reviewed is in the chat box,
  ready to be changed, explained or tested.
- **Reuse it outside the app.** The same passage is already on the system clipboard,
  so it can go into a file, a commit message, a ticket, an email, or another AI window.
- **Keep your flow.** The text lands at the caret, so it drops into a half-written
  message instead of replacing it.

Whether you are writing code, drafting a document, or digging into a long answer, it
means fewer keystrokes, fewer transcription mistakes, and less time spent retyping
what is already on screen.

## Install

### Option A - from the plugin catalog (easiest, no folders)

1. Open Hermes Desktop.
2. Open **Settings > Plugins** (or the **Market** panel and its **Plugins** tab).
3. Search for **Selection to Chat Box** (or `selection-to-chat-box`).
4. Press **Install**. The app downloads the plugin into its own `desktop-plugins`
   folder and switches it on for you.
5. If nothing happens straight away, open the command palette (`Ctrl+K`, or `Cmd+K`
   on macOS), type **Reload desktop plugins** and press Enter.

![Installing from the plugins page](install-1-market.png)

### Option B - copy the folder by hand (works without the catalog)

1. Find your Hermes home folder. It is the folder that contains `hermes-agent` and
   `desktop-plugins`. On Windows it is usually
   `%LOCALAPPDATA%\hermes`; if you run Hermes from a USB stick it is the
   `hermes` folder on that stick. `hermes --version` prints it as
   **Install directory**.
2. Inside it, open the **`desktop-plugins`** folder.
3. Create a new folder inside it named exactly **`selection-to-chat-box`**.
4. Put this repository's `desktop/plugin.js` into that folder, so you end up with:

   ```
   <hermes home>/
     desktop-plugins/
       selection-to-chat-box/
         plugin.js          <-- the file from this repo's desktop/ folder
   ```

   The folder name does not have to match anything, but keeping it identical to the
   plugin id makes it easy to find later.

   ![The desktop-plugins folder](install-2-folder.png)

5. Back in Hermes Desktop, open the command palette (`Ctrl+K` / `Cmd+K`), type
   **Reload desktop plugins**, press Enter.
6. Check it worked: open the palette again and type `middle`. You should see three
   rows - *Middle-click paste: on / off*, *same line / new paragraph*, and
   *Paste the current selection into the chat box*.

### Uninstall

Delete the `selection-to-chat-box` folder from `desktop-plugins`, then
**Reload desktop plugins** from the palette. Nothing else is touched: the plugin
stores only two booleans, and they go away with the folder.

---

### Palette rows (optional)

| Palette row | What it does |
| --- | --- |
| `Middle-click paste: on / off` | Turn the gesture off without uninstalling |
| `Middle-click paste: same line / new paragraph` | Insert on the same line, or after a blank line |
| `Paste the current selection into the chat box` | The same thing, on demand (handy on a trackpad) |

## How it behaves

- **Copy, don't destroy your place.** The middle press is taken at `mousedown`, and
  that default is what starts Chromium's autoscroll pan; suppressing it is what keeps
  the gesture from being spent on stopping a scroll.
- **Every conversation surface.** A room's chat box can be its own `<textarea>` rather
  than the app's core composer, so the plugin resolves a target in this order:
  1. the editable under the pointer,
  2. the chat box of the pane the highlighted text lives in,
  3. the box that had focus last and is still on screen,
  4. the app's own composer, through the plugin SDK.
- **Clipboard first.** The passage goes through the app's own copy path (IPC first)
  before the insert, so even a surface that refuses the text leaves you a `Ctrl+V`.
- **Left alone on purpose:** links and tab strips (the middle button already means
  "open in a new tab" / "close this tab" there), a highlight made *inside* a text box
  (pasting it back would duplicate it), and any screen with nothing to type into (the
  press stays native).

## Privacy

- Reads only the current text selection, and only when the middle button is pressed.
- Writes exactly two things: the system clipboard and the chat box you were typing in.
- **No network calls, no telemetry, no stored content.** The two settings are the only
  thing persisted, through the plugin SDK's own storage.
- No shell commands, no background processes, no credentials.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Nothing happens on middle-click | Palette -> `Middle-click paste: on / off` should say **on** |
| No palette rows at all | The plugin is not loaded: check the folder layout above, then **Reload desktop plugins** |
| Text went to the wrong window | Update to 1.0.1+ (older builds guessed by focus history) |
| Trackpad, no middle button | Use the palette row `Paste the current selection into the chat box` |

## Development

```bash
node tests/plugin.test.mjs      # offline: stub SDK + fake DOM
hermes plugins validate .       # manifest + SDK-surface admission checks
```

`tests/node_modules/@hermes/plugin-sdk/` is a stub so the plugin's bare SDK import
resolves without the app; it is checked in on purpose.

## License

MIT.
