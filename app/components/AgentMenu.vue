<template>
  <v-menu context-menu>
    <template #activator="{ props: activator }">
      <slot :props="activator" />
    </template>

    <v-list density="compact">
      <v-list-item
        :disabled="ending"
        prepend-icon="mdi-close"
        :title="t('close')"
        @click="end()"
      />
    </v-list>
  </v-menu>

  <v-dialog v-model="confirming" max-width="480">
    <v-card :title="t('confirmTitle')">
      <v-card-text>
        <p class="text-break">{{ agent.title }}</p>
        <p class="mt-2 text-warning">{{ t('confirmText') }}</p>
      </v-card-text>

      <v-card-actions>
        <v-btn :text="t('cancel')" @click="confirming = false" />
        <v-btn color="error" :text="t('close')" variant="tonal" @click="end(true)" />
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-snackbar
    color="error"
    :model-value="!!failure"
    :text="failure ? t(`failure.${failure}`) : ''"
    @update:model-value="failure = null"
  />
</template>

<script setup lang="ts">
  const props = defineProps<{ agent: AgentSummary }>()

  const { refresh } = useAgents()
  const { close } = usePanes()

  const ending = ref(false)
  const confirming = ref(false)
  const failure = ref<Exclude<EndFailure, 'not-idle'> | null>(null)

  /** Ends the agent. The server asks for `force` when that could interrupt it. */
  async function end (force = false) {
    if (ending.value) return
    const key = agentKey(props.agent)
    ending.value = true
    confirming.value = false
    failure.value = null
    try {
      await $fetch(agentUrl(key), { method: 'DELETE', query: force ? { force } : {} })
      close(key)
      await refresh()
    } catch (error) {
      const reason = (error as { data?: { data?: { reason?: EndFailure } } }).data?.data?.reason ?? 'failed'
      if (reason === 'not-idle') confirming.value = true
      else failure.value = reason
    } finally {
      ending.value = false
    }
  }

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  close: セッションを閉じる
  confirmTitle: セッションを閉じますか？
  confirmText: エージェントは待機中ではない可能性があります。進行中の作業は中断されます。
  cancel: キャンセル
  failure:
    no-process: 終了するプロセスを特定できませんでした
    failed: セッションを閉じられませんでした
en:
  close: Close session
  confirmTitle: Close this session?
  confirmText: The agent may not be idle. Its current work will be interrupted.
  cancel: Cancel
  failure:
    no-process: Could not tell which process to end
    failed: Could not close the session
</i18n>
