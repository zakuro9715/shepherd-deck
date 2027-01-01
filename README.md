# Shepherd-deck

# Shepherd-deck is enhanced tmux web frontend inspired by tweetdeck.

## Setup

- Install [pm2](https://github.com/unitech/pm2)

## Access from other devices

`pnpm tunnel` makes the dashboard available to the devices of your [Tailscale](https://tailscale.com) network while it
runs at `PORT` (8888). It prints the URL once the dashboard is ready. Set a password in `.env.tunnel`, which Git ignores,
or in the environment:

```sh
TUNNEL_PASSWORD=...
```

If `.env.tunnel` exists, `pnpm dev` starts the tunnel too and stops it at the end.

Tailscale needs this once:

- Let your user change what it serves: `sudo tailscale set --operator=$USER`
- Enable Serve for the network, at the link that `pnpm tunnel` prints.

Everything that goes through the tunnel needs the password, including the source that the development server serves.
Anyone who has it can run commands on this machine. Logins last for 7 days or until the tunnel stops. After 10 failed
attempts within a minute, nobody can log in until the minute is over.

Do not serve the port of the dashboard directly, since it would skip the password.

## Configuration

All settings can be set in `~/.config/shepherd-deck/config.yaml` (or below `$XDG_CONFIG_HOME`). They take precedence
over the settings in the browser. Edit the file in the settings of the dashboard, which checks it and applies it at once,
or with any other editor and reload the page.

```yaml
language: en
baseFontSize: 16
agentBar:
  position: bottom
sessionTitle:
  position: top
shortcuts:
  nextTab: Ctrl+Tab
  previousTab: Alt+Shift+P
  addTab: Alt+N
  nextSession: null # disabled
  previousSession: Ctrl+Shift+Tab
tabs:
  default: [conversation, screen, git]
  initial: screen
  tmuxWithoutAgent: true
terminal:
  fontSize: 14
```

All of them are optional. Invalid ones are ignored and reported in the output of the server.

### `language`

`ja` or `en`. Without it, the page follows the browser.

### `baseFontSize`

Size that the text of the page is relative to, in pixels, from 10 to 32. Terminals have their own setting.

### `agentBar`

- `position`: `top` or `bottom` of the window.

### `sessionTitle`

The bar with the title and the directory of a session.

- `position`: `top` or `bottom` of the session.

### `shortcuts`

A shortcut is a key after any of `Ctrl`, `Alt`, `Shift` and `Meta`, in any order and case. Characters and `Space` need
`Ctrl`, `Alt` or `Meta`. Other keys are `Tab`, `Enter`, `Backspace`, `Delete`, `Insert`, `Home`, `End`, `PageUp`,
`PageDown`, `Up`, `Down`, `Left`, `Right`, `ContextMenu` and `F1` to `F24`.

### `tabs`

The kinds of tabs are `conversation`, `screen` (the agent), `terminal`, `tmux` and `git`.

- `default`: tabs that every session shows from the start, in this order, at least one.
- `initial`: tab that sessions open with. It should be one of the default tabs.
- `tmuxWithoutAgent`: whether tmux tabs open a separate session instead of the agent's.

### `terminal`

- `fontSize`: size of the text in pixels, from 6 to 72.
