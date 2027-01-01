# Shepherd-deck

# Shepherd-deck is enhanced tmux web frontend inspired by tweetdeck.

## Setup

- Install [pm2](https://github.com/unitech/pm2)

## Development

`pnpm dev` runs the dashboard at `PORT` (8888). In WSL, it also keeps Windows from going to sleep by itself while it
runs. The display can still turn off, and closing the lid or choosing to sleep works as usual.

## Access from other devices

[Tailscale](https://tailscale.com) connects your devices in a private network, so the dashboard is available on a phone
without being on the public internet.

### On the machine with the dashboard

1. [Install Tailscale](https://tailscale.com/download), in WSL if the dashboard runs there, and log in: `sudo tailscale up`
2. Let your user change what it serves: `sudo tailscale set --operator=$USER`
3. Run `pnpm dev`. The first time, it prints a link to enable Serve for your network. Open it, and start again if the URL
   does not follow.
4. Once the dashboard is ready, it prints the URL: `➜ Tunnel: https://<machine>.<network>.ts.net/`

If the dashboard already runs at `PORT` (8888) in another way, `pnpm tunnel` only makes it available.

### On the phone or another device

1. Install the Tailscale app, and log in to the same account.
2. Turn the connection on.
3. Open the URL. The menu of the browser can add it to the home screen as an app.

### If it does not work

- **The name is not found**: the device is not connected. `tailscale status` on the machine shows which ones are. Also
  turn on "Use Tailscale DNS" in the app, and turn off other VPNs, as Android only allows one at a time.
- **The name is not found on the machine itself**: WSL does not use the names of Tailscale. Open `http://localhost:8888`.
- **Forbidden**: the device belongs to another account, or has a tag.
- **`listener already exists for port 443`**: another tunnel is running.
- **The page opens but does not work**: the button for the console output in the title bar shows errors.

### Security

There is no password. All devices that are logged in to the same Tailscale account as this machine have access and can
run commands on it, so remove lost ones in the [admin console](https://login.tailscale.com/admin/machines). Devices of
other users and tagged devices have no access.

Do not serve the port of the dashboard in another way, since it would skip this check.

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

The kinds of tabs are `conversation`, `screen` (the agent), `terminal`, `tmux`, `git` and `pr` (the
pull request of the branch, which needs the [GitHub CLI](https://cli.github.com)).

- `default`: tabs that every session shows from the start, in this order, at least one.
- `initial`: tab that sessions open with. It should be one of the default tabs.
- `tmuxWithoutAgent`: whether tmux tabs open a separate session instead of the agent's.

### `terminal`

- `fontSize`: size of the text in pixels, from 6 to 72.
