<template>
  <v-bottom-sheet v-model="open">
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        :append-icon="open ? 'mdi-chevron-down' : 'mdi-chevron-up'"
        :aria-label="t('select')"
        class="flex-1-1-0 min-w-0 [&>.v-btn\_\_content]:min-w-0"
        :prepend-icon="selected ? AGENT_KINDS[selected.kind].icon : undefined"
        size="large"
        variant="text"
      >
        <span class="text-truncate">{{ selected?.title ?? t('select') }}</span>
        <AgentStatusChip v-if="selected" class="ms-2" icon-only :status="selected.status" />
      </v-btn>
    </template>

    <v-sheet class="overflow-y-auto" max-height="70vh" rounded="t-lg">
      <AgentList
        :agents="agents"
        :failed="false"
        :failed-kinds="[]"
        :open-keys="[]"
        :selected-key="selectedKey"
        @select="select"
        @started="select"
      />
    </v-sheet>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
  const props = defineProps<{ agents: ListedAgent[], selectedKey: string | null }>()
  const emit = defineEmits<{ select: [key: string] }>()

  const open = ref(false)
  const selected = computed(() => props.agents.find(agent => agentKey(agent) === props.selectedKey))

  function select (key: string) {
    open.value = false
    emit('select', key)
  }

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  select: セッションを選択
en:
  select: Select a session
</i18n>
