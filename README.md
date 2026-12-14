# Hermes Desktop: Selection to Composer

**A desktop plugin for Hermes Agent for Desktop - the Hermes Desktop app.** Highlight
text in any conversation, press the middle mouse button, and the passage is copied to
the system clipboard and dropped into the message box you were about to type in.

- App: **Hermes Agent for Desktop** (Hermes Desktop, Windows/macOS/Linux)
- Kind: desktop-only plugin (`desktop/plugin.js`), no agent half, no Python


```
highlight text  ->  middle-click (wheel press)  ->  clipboard + composer
```

## What it does

- **Copy, don't destroy your place.** The middle press is taken at `mousedown`
  and that default is what starts Chromium's autoscroll pan; suppressing it is
  what keeps the gesture from being spent on stopping a scroll.
- **Every conversation surface.** Core chats, tiled chats, bot rooms and group
  rooms all work. A room's composer can be its own `<textarea>` rather than the
  app's core composer, so the plugin resolves a target in this order:
  1. the editable under the pointer,
  2. the editable that had focus last and is still on screen,
  3. `host.composer.insertText` - the SDK's programmatic-draft path for the core
     composer (`@`-file and `/` tokens hydrate into chips).
- **Clipboard first.** The passage goes through the app's own copy path
  (`writeClipboardText`, IPC-first) before the insert, so even a surface that
  refuses the text still leaves you a `Ctrl+V`.
- **Insert modes.** Append on the same line (default) or start a new paragraph.

## Deliberately left alone

- Links and tab strips: there the middle button already means "open in a new
  tab" / "close this tab".
- A highlight made *inside* an input box: pasting it back into its own source
  would just duplicate it.
- Surfaces with nothing to type into: the press is not taken, so the native
  middle-click behaviour survives.

## Settings

Everything lives in the command palette (CmdK / Ctrl-K), no settings page:

| Row | Effect |
| --- | --- |
| `Middle-click paste: on / off` | Disable the gesture without uninstalling |
| `Middle-click paste: same line / new paragraph` | Insert mode |
| `Paste the current selection into the message box` | The gesture, on demand |

## Install

From the catalog (once listed):

```bash
hermes plugins install selection-to-composer
```

By hand - copy this repository's `desktop/` folder to
`<hermes home>/desktop-plugins/selection-to-composer/` as `plugin.js`
(the folder name must equal the plugin id), then reload desktop plugins from CmdK.

## Privacy and disclosure

- Reads only the current text selection, and only when the middle button is
  pressed.
- Writes exactly two things: the system clipboard and the message box you were
  typing in.
- **No network calls, no telemetry, no stored content.** The two settings above
  are the only thing persisted, through the plugin SDK's own storage.
- No shell commands, no background processes, no credentials.

## Limitations

- Middle-click is a three-button-mouse gesture; on a trackpad without a middle
  button there is nothing to bind (use the palette row instead).
- A `<textarea>` composer receives plain text: rich tokens stay literal there.
- Windows/Linux only for the autoscroll interaction this suppresses; on macOS the
  same handler simply never sees an autoscroll pan.

## Development

```bash
node tests/plugin.test.mjs      # offline: stub SDK + fake DOM
hermes plugins validate .       # manifest + SDK-surface admission checks
```

`tests/node_modules/@hermes/plugin-sdk/` is a stub so the plugin's bare SDK
import resolves without the app; it is checked in on purpose.

## License

MIT.
