<template>
  <v-select
    v-for="setting in settings"
    :key="setting.label"
    class="mb-4"
    density="compact"
    :disabled="setting.isConfigured"
    :hint="setting.isConfigured ? t('configured') : undefined"
    :items="BAR_POSITIONS.map(value => ({ title: t(value), value }))"
    :label="t(setting.label)"
    :model-value="setting.position"
    persistent-hint
    variant="outlined"
    @update:model-value="setting.setPosition"
  />
</template>

<script setup lang="ts">
  const settings = reactive([
    { label: 'agentBar', ...useAgentBarPosition() },
    { label: 'sessionTitle', ...useSessionTitlePosition() },
  ])

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  agentBar: エージェントバーの位置
  sessionTitle: セッションのタイトルバーの位置
  top: 上
  bottom: 下
  configured: config.yaml で設定されています
en:
  agentBar: Position of the agent bar
  sessionTitle: Position of the session title bar
  top: Top
  bottom: Bottom
  configured: Set in config.yaml
</i18n>
