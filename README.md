# Shepherd-deck

# Shepherd-deck is enhanced tmux web frontend inspired by tweetdeck.

## Setup

- Install [pm2](https://github.com/unitech/pm2)

## Configuration

Shortcuts can be set in `~/.config/shepherd-deck/config.yaml` (or below `$XDG_CONFIG_HOME`). They take precedence over
the settings in the browser. Reload the page to apply changes.

```yaml
shortcuts:
  nextTab: Ctrl+Tab
  addTab: Alt+N
  nextSession: null # disabled
```

A shortcut is a key after any of `Ctrl`, `Alt`, `Shift` and `Meta`, in any order and case. Characters and `Space` need
`Ctrl`, `Alt` or `Meta`. Other keys are `Tab`, `Enter`, `Backspace`, `Delete`, `Insert`, `Home`, `End`, `PageUp`,
`PageDown`, `Up`, `Down`, `Left`, `Right`, `ContextMenu` and `F1` to `F24`.
