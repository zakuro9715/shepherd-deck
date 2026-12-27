<template>
  <v-sheet
    ref="pane"
    :aria-label="data?.title"
    border="e"
    class="d-flex flex-column"
    color="background"
    :data-session-key="sessionKey"
    tabindex="-1"
    tag="section"
    @keydown.capture="nextTab"
  >
    <v-list-item
      :active="active"
      border="b"
      class="flex-0-0 bg-surface"
      color="primary"
      density="compact"
      :title="data?.title"
    >
      <AgentPath :path="data?.cwd ?? ''" />

      <template #append>
        <AgentStatusChip v-if="data && !ended" :status="data.status" />

        <v-menu v-if="splittable" location="bottom end">
          <template #activator="{ props: activator }">
            <v-btn
              v-bind="activator"
              :aria-label="t('addPane')"
              :disabled="panes.keys.length >= MAX_PANES || otherAgents.length === 0"
              icon="mdi-view-split-vertical"
              size="small"
              :title="t('addPane')"
              variant="text"
            />
          </template>

          <v-list density="compact" max-width="360">
            <v-list-subheader>{{ t('addPaneHint') }}</v-list-subheader>

            <v-list-item
              v-for="agent in otherAgents"
              :key="agentKey(agent)"
              :subtitle="agent.cwd"
              :title="agent.title"
              @click="emit('open', agentKey(agent))"
            >
              <template #prepend>
                <v-icon :icon="AGENT_KINDS[agent.kind].icon" size="16" />
              </template>
            </v-list-item>
          </v-list>
        </v-menu>

        <v-btn
          v-if="closable"
          :aria-label="t('closePane')"
          icon="mdi-close"
          size="small"
          :title="t('closePane')"
          variant="text"
          @click="emit('close')"
          @focusin.stop
          @pointerdown.stop
        />
      </template>
    </v-list-item>

    <v-tabs
      ref="tabList"
      v-model="tab"
      border="b"
      class="flex-0-0"
      color="primary"
      density="compact"
    >
      <v-tab
        v-for="item in tabs"
        :key="item.value"
        :prepend-icon="item.icon"
        size="small"
        :text="item.value === 'git' ? 'Git' : t(item.value)"
        :value="item.value"
      />
    </v-tabs>

    <v-alert
      v-if="error"
      class="flex-0-0"
      density="compact"
      :text="ended ? t('ended') : t('sessionError')"
      tile
      :type="ended ? 'info' : 'error'"
      variant="tonal"
    >
      <template v-if="ended && data && hasSession" #append>
        <v-btn
          :loading="starting"
          size="small"
          :text="t('resume')"
          variant="text"
          @click="resume()"
        />
      </template>
    </v-alert>

    <!-- These stay mounted once they were opened, so that switching tabs keeps their content. -->
    <AgentScreen
      v-show="tab === 'screen'"
      :key="screenVersion"
      :autofocus="active || !closable"
      class="flex-1-1-0"
      :session-key="sessionKey"
      :visible="tab === 'screen'"
      @move="moveHere"
    />

    <v-dialog v-model="confirming" max-width="480">
      <v-card :title="t('moveTitle')">
        <v-card-text>
          <p>{{ t('moveText') }}</p>
          <p v-if="data?.status === 'busy'" class="mt-2 text-warning">{{ t('moveBusy') }}</p>
        </v-card-text>

        <v-card-actions>
          <v-btn :text="t('cancel')" @click="confirming = false" />
          <v-btn color="primary" :text="t('move')" variant="tonal" @click="resume(true)" />
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-snackbar color="error" :model-value="!!failure" :text="t('startFailed')" @update:model-value="failure = null" />

    <TerminalView
      v-if="terminalOpened"
      v-show="tab === 'terminal'"
      class="flex-1-1-0"
      :session-key="sessionKey"
      :visible="tab === 'terminal'"
    />

    <GitView
      v-if="gitOpened"
      v-show="tab === 'git'"
      class="flex-1-1-0"
      :session-key="sessionKey"
      :visible="tab === 'git'"
    />
  </v-sheet>
</template>

<script setup lang="ts">
  const props = defineProps<{
    sessionKey: string
    /** Marks the pane that the agent lists act on */
    active: boolean
    closable: boolean
    /** Whether there is room for another pane */
    splittable: boolean
  }>()
  const emit = defineEmits<{ close: [], open: [key: string], rename: [key: string] }>()

  const { data, error, refresh } = usePolling(() => $fetch<AgentSummary>(agentUrl(props.sessionKey)))

  const ended = computed(() => (error.value as { statusCode?: number } | null)?.statusCode === 404)

  const { panes } = usePanes()
  const { data: agents } = useAgents()
  const otherAgents = computed(() =>
    sortByDirectory(agents.value?.agents ?? []).filter(agent => !panes.value.keys.includes(agentKey(agent))))

  const { starting, failure, start } = useStartAgent()
  const tabs = [
    { value: 'screen', icon: 'mdi-monitor' },
    { value: 'terminal', icon: 'mdi-console' },
    { value: 'git', icon: 'mdi-source-branch' },
  ] as const
  const tab = ref<(typeof tabs)[number]['value']>('screen')
  const tabList = useTemplateRef('tabList')
  const { shortcut } = useSessionShortcut('sessionTabShortcut')

  async function nextTab (event: KeyboardEvent) {
    if (event.defaultPrevented || !shortcut.value || sessionShortcutKey(event) !== shortcut.value) return
    event.preventDefault()
    event.stopPropagation()

    const next = tabs[(tabs.findIndex(item => item.value === tab.value) + 1) % tabs.length]!
    tab.value = next.value
    await nextTick()

    const list = tabList.value?.$el as HTMLElement | undefined
    if (tab.value === next.value && (document.activeElement === event.target || document.activeElement === document.body)) {
      list?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus()
    }
  }

  const screenVersion = ref(0)
  const terminalOpened = ref(false)
  const gitOpened = ref(false)
  watch(tab, () => {
    if (tab.value === 'terminal') terminalOpened.value = true
    if (tab.value === 'git') gitOpened.value = true
  })

  // Agents get their id with their first session. Before that, they are known by their process.
  const hasSession = computed(() => !props.sessionKey.includes(':pid-'))
  watch(data, value => {
    if (!value || agentKey(value) === props.sessionKey) return
    emit('rename', agentKey(value))
  })

  const confirming = ref(false)
  /** Keeps the pane of an ended agent open, to try again */
  let resumeFailed = false
  watch(data, () => {
    resumeFailed = false
  })

  function moveHere () {
    // Only Codex can show a session in several terminals.
    if (data.value?.kind === 'codex') resume()
    else confirming.value = true
  }

  /** Continues the session in a terminal of the dashboard. */
  async function resume (takeover = false) {
    confirming.value = false
    if (!data.value) return
    const { kind, id, cwd } = data.value
    resumeFailed = !await start({ kind, cwd, resume: id, takeover })
    if (resumeFailed) return
    screenVersion.value++
    tab.value = 'screen'
    refresh()
  }

  // A single response can miss an agent whose state is just being written.
  const MISSES_TO_CLOSE = 2
  let misses = 0

  // Every failed request brings a new error. Moving an agent here ends it for a moment.
  watch(error, () => {
    misses = ended.value && !starting.value ? misses + 1 : 0
    if (misses >= MISSES_TO_CLOSE && !resumeFailed) emit('close')
  })

  const pane = useTemplateRef('pane')

  // Many panes do not fit at once. A pane under the pointer stays put, as moving it would break the click.
  function showActive () {
    if (props.active && !pane.value?.$el.matches(':hover')) pane.value?.$el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  onMounted(showActive)
  watch(() => props.active, showActive, { flush: 'post' })

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  sessionError: セッションを取得できませんでした。再試行しています。
  ended: このエージェントは終了しました
  screen: エージェント
  terminal: ターミナル
  resume: ここで再開
  startFailed: ここで開けませんでした
  moveTitle: ここで開き直しますか？
  moveText: 別の端末で動いているエージェントを終了し、同じ会話をダッシュボードで再開します。サーバーを止めると、このエージェントも終了します。
  moveBusy: 処理中です。進行中の作業は中断されます。
  move: 終了してここで開く
  cancel: キャンセル
  addPane: ペインを追加
  addPaneHint: 新しいペインで開く（一覧を Ctrl+クリックでも可）
  closePane: ペインを閉じる
en:
  sessionError: Could not load the session. Retrying.
  ended: This agent has ended
  screen: Agent
  terminal: Terminal
  resume: Resume here
  startFailed: Could not open it here
  moveTitle: Reopen here?
  moveText: This ends the agent in its other terminal and resumes the same conversation in the dashboard. It will end when the server is stopped.
  moveBusy: The agent is busy. Its current work will be interrupted.
  move: End it and open here
  cancel: Cancel
  addPane: Add pane
  addPaneHint: Open in a new pane (or Ctrl+click in a list)
  closePane: Close pane
</i18n>
