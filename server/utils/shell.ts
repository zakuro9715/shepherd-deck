import { delimiter, sep } from 'node:path'

/** What the server and the package manager that started it add for themselves. */
const OWN_VARIABLES = /^(?:p?npm_.*|PNPM_SCRIPT_SRC_DIR|INIT_CWD|NODE|NODE_ENV|NODE_OPTIONS|NODE_PATH|HOST|PORT|(?:NITRO|NUXT|VITE)_.*|TMUX|TMUX_PANE)$/

/** The environment for commands in other projects, without the traces of this one. */
export function shellEnvironment (env: NodeJS.ProcessEnv, ownDirectory: string): NodeJS.ProcessEnv {
  const entries = Object.entries(env).filter(([name]) => !OWN_VARIABLES.test(name))
  const path = env.PATH?.split(delimiter).filter(directory => !directory.startsWith(ownDirectory + sep)).join(delimiter)
  return { ...Object.fromEntries(entries), PATH: path }
}

/** Prepares text for a paste. Escape sequences could end the paste early and act as keys. */
export function pastedText (text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, '')
}
