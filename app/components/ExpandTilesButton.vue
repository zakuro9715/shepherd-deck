<template>
  <v-btn
    :aria-label="t('expand')"
    :aria-pressed="detailed"
    :icon="detailed ? 'mdi-unfold-less-horizontal' : 'mdi-unfold-more-horizontal'"
    size="small"
    :title="t('expand')"
    variant="text"
    @click="toggle"
  />
</template>

<script setup lang="ts">
  const { detailed, toggle } = useDetailedTiles()

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  expand: Expand
en:
  expand: Expand
</i18n>
