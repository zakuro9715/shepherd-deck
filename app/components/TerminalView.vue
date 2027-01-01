<template>
  <v-sheet class="d-flex flex-column overflow-hidden" color="surface">
    <v-alert
      v-if="state !== 'open'"
      class="flex-0-0"
      density="compact"
      :text="t(tmux && state === 'exited' ? 'detached' : state)"
      tile
      :type="state === 'exited' ? 'info' : 'error'"
      variant="tonal"
    >
      <template v-if="state !== 'not-running'" #append>
        <v-btn size="small" :text="t('reopen')" variant="text" @click="open" />
      </template>
    </v-alert>

    <div class="flex-1-1-0 overflow-hidden pa-2">
      <div ref="container" class="fill-height" />
    </div>

    <TerminalKeys v-if="state === 'open'" :container="container" @press="send({ type: 'input', data: $event })" />
  </v-sheet>
</template>

<script setup lang="ts">
  const props = defineProps<{
    sessionKey: string
    /** Tells the shells of a session apart */
    shell: string
    /** Shows tmux instead of a plain shell */
    tmux: boolean
    visible: boolean
    /** Whether to take the focus when the terminal is ready. Several panes can open at once. */
    autofocus: boolean
  }>()

  const container = useTemplateRef('container')
  let resizeObserver: ResizeObserver | undefined

  const { withoutAgent } = useTmuxWithoutAgent()
  const view = computed(() => props.tmux ? `&view=${withoutAgent.value ? 'own-tmux' : 'tmux'}` : '')

  const { state, connect, send } = useTerminalSocket(
    () => `/api/terminal?agent=${encodeURIComponent(props.sessionKey)}&shell=${encodeURIComponent(props.shell)}${view.value}`,
    message => {
      if (message.type === 'output') {
        terminal()?.write(message.data, () => send({ type: 'ack', length: message.data.length }))
        return
      }
      terminal()?.resize(message.cols, message.rows)
      terminal()?.write(message.data, () => {
        fit()
        sendSize()
      })
    },
  )

  function sendSize () {
    const screen = terminal()
    if (screen) send({ type: 'resize', cols: screen.cols, rows: screen.rows })
  }

  function fit () {
    const size = fittingSize()
    if (size) terminal()?.resize(size.cols, size.rows)
  }

  function open () {
    terminal()?.reset()
    connect()
    terminal()?.focus()
  }

  const { terminal, fittingSize } = useXterm(container, { scrollback: 5000 }, fit, () => {
    terminal()?.onData(data => {
      send({ type: 'input', data })
    })
    terminal()?.onResize(sendSize)
    fit()
    resizeObserver = new ResizeObserver(fit)
    resizeObserver.observe(container.value!)
    connect()
    if (props.autofocus && props.visible) terminal()?.focus()
  })

  onBeforeUnmount(() => resizeObserver?.disconnect())

  // The focus stays in the settings.
  watch(view, () => {
    if (!terminal()) return
    terminal()?.reset()
    connect()
  })

  watch(() => props.visible, async visible => {
    if (!visible) return
    // The parent shows this component after its props have changed, and hidden elements take no focus.
    await nextTick()
    terminal()?.focus()
  })

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  exited: シェルが終了しました
  detached: tmux との接続が終了しました
  not-running: このエージェントは終了しているため、ターミナルを開けません
  no-terminal: ターミナルを開けませんでした
  failed: ターミナルを開けませんでした
  disconnected: サーバーとの接続が切れました
  reopen: 開き直す
en:
  exited: The shell has exited
  detached: Disconnected from tmux
  not-running: Cannot open a terminal, because this agent has ended
  no-terminal: Could not open a terminal
  failed: Could not open a terminal
  disconnected: The connection to the server was lost
  reopen: Reopen
</i18n>
