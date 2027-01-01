<template>
  <v-select
    class="mb-4"
    density="compact"
    :disabled="isConfigured"
    :hint="isConfigured ? t('configured') : undefined"
    :items="AGENT_BAR_POSITIONS.map(value => ({ title: t(value), value }))"
    :label="t('position')"
    :model-value="position"
    persistent-hint
    variant="outlined"
    @update:model-value="setPosition"
  />
</template>

<script setup lang="ts">
  const { position, isConfigured, setPosition } = useAgentBarPosition()

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  position: エージェントバーの位置
  top: 上
  bottom: 下
  configured: config.yaml で設定されています
en:
  position: Position of the agent bar
  top: Top
  bottom: Bottom
  configured: Set in config.yaml
</i18n>
