<template>
  <v-layout-item model-value :position="position" :size="height">
    <v-sheet ref="bar" :border="position === 'top' ? 'b' : 't'" class="d-flex align-center pa-1">
      <!-- A list of all sessions would take up much of a narrow screen. -->
      <SessionPicker
        v-if="mobile"
        :agents="agents"
        :selected-key="selectedKey"
        @select="emit('select', $event, false)"
      />

      <template v-else>
        <!-- The height is limited, so that many sessions leave room for the page. -->
        <nav
          ref="group"
          :aria-label="t('runningAgents')"
          class="d-flex flex-wrap flex-1-1-0 overflow-y-auto max-h-[40vh]"
        >
          <section
            v-for="({ repository, agents: members }, index) in groups"
            :key="repository"
            class="d-flex flex-column align-start max-w-full px-1"
            :class="{ 'border-s': index > 0 }"
          >
            <v-btn
              :append-icon="members.length > 1 ? 'mdi-view-split-vertical' : undefined"
              :aria-pressed="isShowing(openKeys, members.map(agentKey))"
              :color="isShowing(openKeys, members.map(agentKey)) ? 'primary' : undefined"
              size="x-small"
              :text="repository.split('/').pop() || t('noRepository')"
              :title="`${repository}\n${t('toggleAll')}`"
              variant="text"
              @click="emit('toggle-all', members.map(agentKey))"
            />

            <v-list v-if="expanded" class="d-flex flex-wrap pa-0 overflow-visible" lines="two" nav>
              <AgentMenu v-for="agent in members" :key="agentKey(agent)" v-slot="{ props: menu }" :agent="agent">
                <AgentListItem
                  v-bind="menu"
                  :active="agentKey(agent) === selectedKey"
                  :agent="agent"
                  :aria-current="agentKey(agent) === selectedKey"
                  class="flex-0-0 ma-0"
                  :detailed="detailed"
                  :open="openKeys.includes(agentKey(agent))"
                  width="240"
                  @click="emit('select', agentKey(agent), $event.ctrlKey || $event.metaKey)"
                />
              </AgentMenu>
            </v-list>

            <div v-else class="d-flex flex-wrap">
              <AgentMenu v-for="agent in members" :key="agentKey(agent)" v-slot="{ props: menu }" :agent="agent">
                <v-btn
                  v-bind="menu"
                  :active="agentKey(agent) === selectedKey || openKeys.includes(agentKey(agent))"
                  :aria-current="agentKey(agent) === selectedKey"
                  class="px-2"
                  :color="agentKey(agent) === selectedKey ? 'primary' : undefined"
                  :prepend-icon="AGENT_KINDS[agent.kind].icon"
                  size="small"
                  :title="`${agent.title}\n${agent.cwd}`"
                  variant="text"
                  @click="emit('select', agentKey(agent), $event.ctrlKey || $event.metaKey)"
                >
                  <v-sheet class="text-truncate" color="transparent" max-width="120">{{ agent.title }}</v-sheet>

                  <template #append>
                    <AgentStatusChip icon-only :status="agent.status" />
                  </template>
                </v-btn>
              </AgentMenu>
            </div>
          </section>
        </nav>

        <!-- Without the details there are no tiles. -->
        <ExpandTilesButton v-if="expanded" />

        <v-btn
          :aria-expanded="expanded"
          :aria-label="t('details')"
          :icon="expanded === (position === 'top') ? 'mdi-chevron-up' : 'mdi-chevron-down'"
          size="small"
          :title="t('details')"
          variant="text"
          @click="expanded = !expanded"
        />
      </template>

      <RefreshButton />
    </v-sheet>
  </v-layout-item>
</template>

<script setup lang="ts">
  const props = defineProps<{
    agents: ListedAgent[]
    /** Agents that are shown when there are several panes */
    openKeys: string[]
    selectedKey: string | null
  }>()
  const emit = defineEmits<{ select: [key: string, newPane: boolean], 'toggle-all': [keys: string[]], 'select-shortcut': [key: string] }>()

  // Narrow screens show one session at a time.
  const { mobile } = useDisplay()

  const groups = computed(() =>
    [...Map.groupBy(sortByDirectory(props.agents), agent => agent.repository)]
      .map(([repository, agents]) => ({ repository, agents }))
      .toSorted((a, b) => a.repository.localeCompare(b.repository)))

  const { shortcut: nextShortcut } = useSessionShortcut('nextSessionShortcut')
  const { shortcut: previousShortcut } = useSessionShortcut('previousSessionShortcut')

  function onShortcut (event: KeyboardEvent) {
    const key = event.defaultPrevented ? undefined : sessionShortcutKey(event)
    if (!key || (key !== nextShortcut.value && key !== previousShortcut.value)) return
    if (event.target instanceof Element && event.target.closest('.v-overlay--active')) return

    const members = groups.value.find(group => group.agents.some(agent => agentKey(agent) === props.selectedKey))?.agents
    if (!members || members.length < 2) return

    const current = members.findIndex(agent => agentKey(agent) === props.selectedKey)
    const offset = key === nextShortcut.value ? 1 : -1
    const next = members[(current + offset + members.length) % members.length]!
    event.preventDefault()
    event.stopPropagation()
    if (!event.repeat) emit('select-shortcut', agentKey(next))
  }

  onMounted(() => window.addEventListener('keydown', onShortcut, true))
  onBeforeUnmount(() => window.removeEventListener('keydown', onShortcut, true))

  // A cookie, so that the server already renders the right height.
  const expanded = useCookie<boolean>('agentBarExpanded', { default: () => false, maxAge: 365 * 24 * 60 * 60, sameSite: 'strict' })

  const { detailed } = useDetailedTiles()

  const { position } = useAgentBarPosition()
  const bar = useTemplateRef('bar')
  /** The layout needs to know it, but it depends on the content. This is the one of a single row. */
  const height = ref(57)
  let resizeObserver: ResizeObserver | undefined
  onMounted(() => {
    const element = bar.value!.$el as HTMLElement
    resizeObserver = new ResizeObserver(() => {
      height.value = element.offsetHeight
    })
    resizeObserver.observe(element)
  })
  onBeforeUnmount(() => resizeObserver?.disconnect())

  const group = useTemplateRef('group')

  function showSelected () {
    group.value?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  onMounted(showSelected)
  watch([() => props.selectedKey, expanded, detailed], showSelected, { flush: 'post' })

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  runningAgents: 起動中のエージェント
  noRepository: その他
  details: 詳しい表示の切り替え
  toggleAll: クリックですべてをペインで開く / 1 つに戻す
en:
  runningAgents: Running agents
  noRepository: Other
  details: Toggle details
  toggleAll: Click to open all in panes, or to go back to one
</i18n>
