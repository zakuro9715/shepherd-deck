<template>
  <v-select
    class="mb-4"
    density="compact"
    :hint="t('hint')"
    :items="TERMINAL_FONT_SIZES.map(size => ({ title: `${size} px`, value: size }))"
    :label="t('terminalFontSize')"
    :model-value="fontSize"
    persistent-hint
    variant="outlined"
    @update:model-value="setFontSize"
  />
</template>

<script setup lang="ts">
  const { fontSize, setFontSize } = useTerminalFontSize()

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  terminalFontSize: 端末の文字サイズ
  hint: エージェント、ターミナル、tmux のタブに使われます。
en:
  terminalFontSize: Terminal font size
  hint: Applies to the Agent, Terminal and tmux tabs.
</i18n>
