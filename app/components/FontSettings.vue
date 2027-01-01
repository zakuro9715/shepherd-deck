<template>
  <v-select
    class="mb-4"
    density="compact"
    :disabled="isConfigured"
    :hint="isConfigured ? t('configured') : t('hint')"
    :items="sizes.map(size => ({ title: `${size} px`, value: size }))"
    :label="t('terminalFontSize')"
    :model-value="fontSize"
    persistent-hint
    variant="outlined"
    @update:model-value="setFontSize"
  />
</template>

<script setup lang="ts">
  const { fontSize, isConfigured, setFontSize } = useTerminalFontSize()
  const sizes = computed(() => isConfigured.value ? [fontSize.value] : TERMINAL_FONT_SIZES)

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  terminalFontSize: 端末の文字サイズ
  hint: エージェント、ターミナル、tmux のタブに使われます。
  configured: config.yaml で設定されています
en:
  terminalFontSize: Terminal font size
  hint: Applies to the Agent, Terminal and tmux tabs.
  configured: Set in config.yaml
</i18n>
