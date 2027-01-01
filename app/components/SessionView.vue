<template>
  <v-sheet
    ref="pane"
    :aria-label="data?.agent.title"
    border="e"
    class="d-flex flex-column"
    color="background"
    :data-session-key="sessionKey"
    tabindex="-1"
    tag="section"
    @keydown.capture="onShortcut"
  >
    <v-list-item
      :active="active"
      :border="titlePosition === 'top' ? 'b' : 't'"
      class="flex-0-0 bg-surface"
      :class="{ 'order-last': titlePosition === 'bottom' }"
      color="primary"
      density="compact"
      :title="data?.agent.title"
    >
      <AgentPath :path="data?.agent.cwd ?? ''" />

      <template #append>
        <AgentStatusChip v-if="data && !ended" :status="data.agent.status" />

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

    <v-sheet ref="tabBar" border="b" class="d-flex align-center flex-0-0" color="transparent">
      <v-tabs
        v-model="tab"
        class="flex-0-1"
        color="primary"
        density="compact"
      >
        <v-tab
          v-for="item in tabs"
          :key="item.id"
          max-width="240"
          :prepend-icon="TAB_ICONS[item.kind]"
          size="small"
          :title="tabName(item)"
          :value="item.id"
          @keydown="$event.key === 'Delete' && closeTab(item)"
          @pointerdown="startDrag($event, item.id)"
        >
          <span class="text-truncate">{{ tabName(item) }}</span>

          <template v-if="isAdded(item)" #append>
            <v-icon
              :aria-label="t('closeTab', { name: tabName(item) })"
              icon="mdi-close"
              size="16"
              :title="t('closeTab', { name: tabName(item) })"
              @click.stop="closeTab(item)"
            />
          </template>
        </v-tab>
      </v-tabs>

      <v-menu v-model="addMenuOpen">
        <template #activator="{ props: activator }">
          <v-btn
            v-bind="activator"
            :aria-label="t('addTab')"
            icon="mdi-plus"
            size="x-small"
            :title="t('addTab')"
            variant="text"
          />
        </template>

        <v-list ref="addList" density="compact">
          <v-list-item
            v-for="item in newTabItems"
            :key="item.title"
            :prepend-icon="item.icon"
            :title="item.title"
            @click="item.open"
          />
        </v-list>
      </v-menu>
    </v-sheet>

    <!-- These stay mounted once they were opened, so that switching tabs keeps their content. -->
    <template v-for="{ id, kind, agent } in tabs.filter(item => opened.has(item.id))" :key="id">
      <SessionConversation
        v-if="kind === 'conversation'"
        v-show="tab === id"
        class="flex-1-1-0"
        :data="data"
        :ended="ended"
        :error="error"
        :resumable="hasSession"
        :starting="starting"
        :wide="wide"
        @resume="resume()"
        @sent="refresh"
      />

      <AgentScreen
        v-else-if="kind === 'screen'"
        v-show="tab === id"
        :key="agent ? 0 : screenVersion"
        :autofocus="active || !closable"
        class="flex-1-1-0"
        :session-key="agent ?? sessionKey"
        :visible="tab === id"
        @move="agent ? emit('open', agent) : moveHere()"
      />

      <TerminalView
        v-else-if="kind === 'terminal' || kind === 'tmux'"
        v-show="tab === id"
        :autofocus="active || !closable"
        class="flex-1-1-0"
        :session-key="sessionKey"
        :shell="id"
        :tmux="kind === 'tmux'"
        :visible="tab === id"
      />

      <PullRequestView
        v-else-if="kind === 'pr'"
        v-show="tab === id"
        class="flex-1-1-0"
        :session-key="sessionKey"
        :visible="tab === id"
      />

      <GitView
        v-else
        v-show="tab === id"
        class="flex-1-1-0"
        :session-key="sessionKey"
        :visible="tab === id"
      />
    </template>

    <v-dialog v-model="confirming" max-width="480">
      <v-card :title="t('moveTitle')">
        <v-card-text>
          <p>{{ t('moveText') }}</p>
          <p v-if="data?.agent.status === 'busy'" class="mt-2 text-warning">{{ t('moveBusy') }}</p>
        </v-card-text>

        <v-card-actions>
          <v-btn :text="t('cancel')" @click="confirming = false" />
          <v-btn color="primary" :text="t('move')" variant="tonal" @click="resume(true)" />
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-snackbar color="error" :model-value="!!failure" :text="t('startFailed')" @update:model-value="failure = null" />
    <v-snackbar color="error" :model-value="!!newAgentFailure" :text="t(newAgentFailure === 'not-installed' ? 'notInstalled' : 'newAgentFailed')" @update:model-value="newAgentFailure = null" />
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
    /** Leaves space beside the messages, to tell the two sides apart */
    wide: boolean
  }>()
  const emit = defineEmits<{ close: [], open: [key: string], rename: [key: string] }>()

  const { data, error, refresh } = usePolling(() => $fetch<SessionResponse>(agentUrl(props.sessionKey)))

  const ended = computed(() => (error.value as { statusCode?: number } | null)?.statusCode === 404)

  const { panes } = usePanes()
  const { data: agents } = useAgents()
  const otherAgents = computed(() =>
    sortByDirectory(agents.value?.agents ?? []).filter(agent => !panes.value.keys.includes(agentKey(agent))))

  const { started, starting, failure, start } = useStartAgent()
  const { failure: newAgentFailure, start: startNewAgent } = useStartAgent()
  const isNew = started.value.includes(props.sessionKey)
  /** Whether the session is only a terminal, without an agent */
  const isShell = props.sessionKey.startsWith('shell:')
  const TAB_ICONS: Record<TabKind, string> = {
    conversation: 'mdi-message-outline',
    screen: 'mdi-monitor',
    terminal: 'mdi-console',
    tmux: 'mdi-view-quilt-outline',
    git: 'mdi-source-branch',
    pr: 'mdi-source-pull',
  }
  const { tabs, add: addTab, show: showTab, isAdded, remove: removeTab, reorder: reorderTab, move: moveTabs } = useSessionTabs(() => props.sessionKey, isNew ? ['screen'] : [], isShell ? ['screen'] : undefined)
  const { initialTab } = useInitialTab()
  const { position: titlePosition } = useSessionTitlePosition()
  const tab = ref<string>(isNew || isShell ? 'screen' : initialTab.value)

  function tabName ({ kind, number, agent: key }: SessionTab) {
    const agent = key ? agents.value?.agents.find(agent => agentKey(agent) === key) : data.value?.agent
    if (kind === 'screen' && agent) return `${AGENT_KINDS[agent.kind].shortLabel} - ${agent.title}`
    return number > 1 ? `${t(kind)} ${number}` : t(kind)
  }

  const tabBar = useTemplateRef('tabBar')
  const { shortcut: nextTabShortcut } = useSessionShortcut('sessionTabShortcut')
  const { shortcut: previousTabShortcut } = useSessionShortcut('previousTabShortcut')
  const { shortcut: addTabShortcut } = useSessionShortcut('addTabShortcut')

  function onShortcut (event: KeyboardEvent) {
    const key = event.defaultPrevented ? undefined : sessionShortcutKey(event)
    if (!key || ![nextTabShortcut.value, previousTabShortcut.value, addTabShortcut.value].includes(key)) return
    event.preventDefault()
    event.stopPropagation()
    if (key === nextTabShortcut.value) switchTab(event, 1)
    else if (key === previousTabShortcut.value) switchTab(event, -1)
    else if (!event.repeat) openAddMenu()
  }

  function focusSelectedTab () {
    const bar = tabBar.value?.$el as HTMLElement | undefined
    bar?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus()
  }

  async function switchTab (event: KeyboardEvent, offset: -1 | 1) {
    const { length } = tabs.value
    const next = tabs.value[(tabs.value.findIndex(item => item.id === tab.value) + offset + length) % length]!
    tab.value = next.id
    await nextTick()

    if (tab.value === next.id && (document.activeElement === event.target || document.activeElement === document.body)) focusSelectedTab()
  }

  let stopDrag: (() => void) | undefined
  onBeforeUnmount(() => stopDrag?.())

  /** Lets the mouse move a tab. Touches scroll the tabs instead. */
  function startDrag (start: PointerEvent, id: string) {
    if (start.button !== 0 || start.pointerType === 'touch') return
    const THRESHOLD = 6
    let dragging = false

    function drag (event: PointerEvent) {
      if (event.pointerId !== start.pointerId) return
      if (!dragging && Math.abs(event.clientX - start.clientX) < THRESHOLD) return
      // The tab can miss the click when it is moved.
      if (!dragging) tab.value = id
      dragging = true
      const elements = [...(tabBar.value?.$el as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]')]
      const before = elements.filter((element, index) => {
        const { left, width } = element.getBoundingClientRect()
        return tabs.value[index]?.id !== id && left + width / 2 < event.clientX
      })
      reorderTab(id, before.length)
    }

    stopDrag?.()
    // Moving the tab in the page would end a capture of the pointer.
    const controller = new AbortController()
    stopDrag = () => controller.abort()
    window.addEventListener('pointermove', drag, { signal: controller.signal })
    for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, stopDrag, { signal: controller.signal })
  }

  /** An added agent tab gets an agent of its own, in the directory of this session. */
  async function openNewAgent (kind: AgentKind) {
    if (!data.value) return
    const key = await startNewAgent({ kind, cwd: data.value.agent.cwd })
    if (key) tab.value = addTab('screen', key)
  }

  function openNewTab (kind: TabKind) {
    tab.value = addTab(kind)
  }

  const newTabItems = computed(() => TAB_KINDS.filter(kind => !isShell || kind !== 'conversation').flatMap(kind => kind === 'screen'
    // Terminals have tabs of their own.
    ? Object.entries(AGENT_KINDS).filter(([agent]) => agent !== 'shell').map(([agent, { label, icon }]) =>
      ({ title: t('newAgent', { agent: label }), icon, open: () => openNewAgent(agent as AgentKind) }))
    : [{ title: t(kind), icon: TAB_ICONS[kind], open: () => openNewTab(kind) }]))

  const addMenuOpen = ref(false)
  // The menu needs the ref of its button for itself.
  const addButton = () => (tabBar.value?.$el as HTMLElement | undefined)?.querySelector<HTMLElement>('[aria-haspopup="menu"]')
  const addList = useTemplateRef('addList')
  /** What had the focus before the shortcut opened the menu, and the tab at that time */
  let beforeMenu: { element: Element | null, tab: string } | null = null

  function openAddMenu () {
    beforeMenu = { element: document.activeElement, tab: tab.value }
    addMenuOpen.value = true
    // Keys must not reach the terminal anymore.
    addButton()?.focus()
    focusAddMenu()
  }

  /** The items take no focus until the menu is in place. */
  async function focusAddMenu (attempts = 20) {
    await nextTick()
    const list = addList.value?.$el as HTMLElement | undefined
    if (!addMenuOpen.value || list?.contains(document.activeElement)) return
    addList.value?.focus('first')
    if (!list?.contains(document.activeElement) && attempts > 0) requestAnimationFrame(() => focusAddMenu(attempts - 1))
  }

  watch(addMenuOpen, open => {
    const before = beforeMenu
    if (open || !before) return
    beforeMenu = null
    // The menu first gives the focus to its button.
    requestAnimationFrame(() => {
      const focused = document.activeElement
      const inMenu = (addList.value?.$el as HTMLElement | undefined)?.contains(focused)
      if (!inMenu && focused !== addButton() && focused !== document.body) return
      if (tab.value === before.tab && before.element instanceof HTMLElement) before.element.focus()
      else focusSelectedTab()
    })
  })

  const screenVersion = ref(0)
  const opened = reactive(new Set([tab.value]))
  watch(tab, id => {
    opened.add(id)
  })

  // The settings can hide the current tab.
  watch(tabs, items => {
    if (!items.some(item => item.id === tab.value)) tab.value = items[0]!.id
  })

  function closeTab (item: SessionTab) {
    if (!isAdded(item)) return
    const { id, kind } = item
    const index = tabs.value.findIndex(item => item.id === id)
    if (tab.value === id) tab.value = tabs.value[index === 0 ? 1 : index - 1]!.id
    opened.delete(id)
    removeTab(id)
    // Its shell would keep running without a way back to it. For tmux, this only detaches from the session.
    if (kind === 'terminal' || kind === 'tmux') $fetch(`${agentUrl(props.sessionKey)}/shells/${id}`, { method: 'DELETE' }).catch(() => {})
  }

  // Agents get their id with their first session. Before that, they are known by their process.
  const hasSession = computed(() => !props.sessionKey.includes(':pid-'))
  watch(data, value => {
    if (!value || agentKey(value.agent) === props.sessionKey) return
    started.value = [...started.value, agentKey(value.agent)]
    moveTabs(agentKey(value.agent))
    emit('rename', agentKey(value.agent))
  })

  const confirming = ref(false)
  /** Keeps the pane of an ended agent open, to try again */
  let resumeFailed = false
  watch(data, () => {
    resumeFailed = false
  })

  function moveHere () {
    // Only Codex can show a session in several terminals.
    if (data.value?.agent.kind === 'codex') resume()
    else confirming.value = true
  }

  /** Continues the session in a terminal of the dashboard. */
  async function resume (takeover = false) {
    confirming.value = false
    if (!data.value) return
    const { kind, id, cwd } = data.value.agent
    resumeFailed = !await start({ kind, cwd, resume: id, takeover })
    if (resumeFailed) return
    screenVersion.value++
    showTab('screen')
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
  conversation: 会話
  screen: エージェント
  terminal: ターミナル
  tmux: tmux
  git: Git
  pr: PR
  addTab: タブを追加
  newAgent: '新しいエージェント: {agent}'
  closeTab: '{name} を閉じる'
  startFailed: ここで開けませんでした
  newAgentFailed: 新しいエージェントを起動できませんでした
  notInstalled: このエージェントのコマンドが見つかりません
  moveTitle: ここで開き直しますか？
  moveText: 別の端末で動いているエージェントを終了し、同じ会話をダッシュボードで再開します。サーバーを止めると、このエージェントも終了します。
  moveBusy: 処理中です。進行中の作業は中断されます。
  move: 終了してここで開く
  cancel: キャンセル
  addPane: ペインを追加
  addPaneHint: 新しいペインで開く（一覧を Ctrl+クリックでも可）
  closePane: ペインを閉じる
en:
  conversation: Conversation
  screen: Agent
  terminal: Terminal
  tmux: tmux
  git: Git
  pr: PR
  addTab: Add tab
  newAgent: 'New agent: {agent}'
  closeTab: 'Close {name}'
  startFailed: Could not open it here
  newAgentFailed: Could not start a new agent
  notInstalled: Could not find the command of this agent
  moveTitle: Reopen here?
  moveText: This ends the agent in its other terminal and resumes the same conversation in the dashboard. It will end when the server is stopped.
  moveBusy: The agent is busy. Its current work will be interrupted.
  move: End it and open here
  cancel: Cancel
  addPane: Add pane
  addPaneHint: Open in a new pane (or Ctrl+click in a list)
  closePane: Close pane
</i18n>
