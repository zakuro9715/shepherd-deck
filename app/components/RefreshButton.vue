<template>
  <v-btn
    :aria-label="t('refresh')"
    icon="mdi-refresh"
    :loading="refreshing"
    size="small"
    :title="t('refresh')"
    variant="text"
    @click="refreshAll"
  />
</template>

<script setup lang="ts">
  const { refreshing, refreshAll } = useRefreshAll()

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  refresh: すべてのセッションを更新
en:
  refresh: Refresh all sessions
</i18n>
