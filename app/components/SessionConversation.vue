<template>
  <v-sheet class="d-flex flex-column overflow-hidden" color="background">
    <div ref="scroller" class="flex-1-1-0 overflow-y-auto" @scroll.passive="onScroll">
      <v-progress-linear v-if="!data && !error" indeterminate />

      <v-container fluid>
        <v-row gap="4">
          <v-col v-if="data?.omitted" cols="12">
            <v-divider>{{ t('omitted', { count: data.omitted }) }}</v-divider>
          </v-col>

          <v-col v-if="data?.entries.length === 0" cols="12">
            <v-empty-state icon="mdi-message-outline" :title="t('noMessages')" />
          </v-col>

          <template v-for="entry in data?.entries ?? []" :key="entry.id">
            <v-col v-if="entry.type === 'tool'" :cols="entry.byUser ? 10 : 12" :offset="entry.byUser ? 2 : 0">
              <SessionToolCall :tool="entry" />
            </v-col>

            <v-col v-else :cols="entry.role === 'user' || wide ? 10 : 12" :offset="entry.role === 'user' ? 2 : 0">
              <v-card
                :aria-label="t(`role.${entry.role}`)"
                :class="{ 'ms-auto': entry.role === 'user' }"
                :color="entry.role === 'user' ? 'primary' : 'secondary'"
                max-width="900"
                role="article"
                variant="tonal"
              >
                <v-card-text v-if="entry.role === 'user'" class="text-pre-wrap text-break">{{ entry.text }}</v-card-text>

                <v-card-text v-else>
                  <MarkdownText :text="entry.text" />
                </v-card-text>
              </v-card>
            </v-col>
          </template>

          <v-col v-if="error" cols="12">
            <v-alert
              density="compact"
              :text="ended ? t('ended') : t('sessionError')"
              :type="ended ? 'info' : 'error'"
              variant="tonal"
            >
              <template v-if="ended && data && resumable" #append>
                <v-btn
                  :loading="starting"
                  size="small"
                  :text="t('resume')"
                  variant="text"
                  @click="emit('resume')"
                />
              </template>
            </v-alert>
          </v-col>
        </v-row>
      </v-container>
    </div>

    <SessionInput v-if="data && !ended" :agent="data.agent" @sent="onSent" />
  </v-sheet>
</template>

<script setup lang="ts">
  const props = defineProps<{
    data: SessionResponse | null
    error: unknown
    ended: boolean
    /** Whether the session can continue after its agent has ended */
    resumable: boolean
    starting: boolean
    /** Leaves space beside the messages, to tell the two sides apart */
    wide: boolean
  }>()
  const emit = defineEmits<{ resume: [], sent: [] }>()

  const scroller = useTemplateRef('scroller')
  let atBottom = true
  let lastScrollTop = 0

  function onScroll () {
    // The last scroll event can arrive after the pane was closed or hidden.
    if (!scroller.value?.clientHeight) return
    const { scrollHeight, scrollTop, clientHeight } = scroller.value
    // Content can also grow below the visible part, so only scrolling up stops following.
    if (scrollHeight - scrollTop - clientHeight < 40) atBottom = true
    else if (scrollTop < lastScrollTop) atBottom = false
    lastScrollTop = scrollTop
  }

  function keepBottom () {
    if (atBottom) scroller.value?.scrollTo(0, scroller.value.scrollHeight)
  }

  function followBottom () {
    atBottom = true
    keepBottom()
  }

  function onSent () {
    followBottom()
    emit('sent')
  }

  watch(() => props.data, keepBottom, { flush: 'post' })

  // The visible part shrinks when the input grows or another pane opens.
  let resizeObserver: ResizeObserver | undefined
  onMounted(() => {
    resizeObserver = new ResizeObserver(keepBottom)
    resizeObserver.observe(scroller.value!)
  })
  onBeforeUnmount(() => resizeObserver?.disconnect())

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  sessionError: セッションを取得できませんでした。再試行しています。
  ended: このエージェントは終了しました
  omitted: '以前の {count} 件は省略されています'
  noMessages: まだ会話はありません
  resume: ここで再開
  role:
    user: ユーザー
    assistant: エージェント
en:
  sessionError: Could not load the session. Retrying.
  ended: This agent has ended
  omitted: '{count} earlier entries are not shown'
  noMessages: No messages yet
  resume: Resume here
  role:
    user: User
    assistant: Agent
</i18n>
