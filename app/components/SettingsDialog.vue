<template>
  <v-dialog v-model="open" max-width="480">
    <template #activator="{ props: activator }">
      <v-btn v-bind="activator" :aria-label="t('title')" icon="mdi-cog-outline" :title="t('title')" />
    </template>

    <v-card :title="t('title')">
      <v-card-text>
        <slot />
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn :text="t('close')" @click="open = false" />
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  const open = ref(false)
  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  title: 設定
  close: 閉じる
en:
  title: Settings
  close: Close
</i18n>
