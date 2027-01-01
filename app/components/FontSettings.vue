<template>
  <v-select
    class="mb-4"
    density="compact"
    :disabled="isBaseConfigured"
    :hint="isBaseConfigured ? t('configured') : t('baseHint')"
    :items="sizeItems(isBaseConfigured ? [baseFontSize] : BASE_FONT_SIZES)"
    :label="t('baseFontSize')"
    :model-value="baseFontSize"
    persistent-hint
    variant="outlined"
    @update:model-value="setBaseFontSize"
  />

  <v-select
    class="mb-4"
    density="compact"
    :disabled="isConfigured"
    :hint="isConfigured ? t('configured') : t('hint')"
    :items="sizeItems(isConfigured ? [fontSize] : TERMINAL_FONT_SIZES)"
    :label="t('terminalFontSize')"
    :model-value="fontSize"
    persistent-hint
    variant="outlined"
    @update:model-value="setFontSize"
  />
</template>

<script setup lang="ts">
  const { fontSize, isConfigured, setFontSize } = useTerminalFontSize()
  const { baseFontSize, isConfigured: isBaseConfigured, setBaseFontSize } = useBaseFontSize()
  const sizeItems = (sizes: number[]) => sizes.map(size => ({ title: `${size} px`, value: size }))

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  baseFontSize: 基本の文字サイズ
  baseHint: 画面全体の文字がこのサイズに合わせて変わります。端末の文字は下で設定します。
  terminalFontSize: 端末の文字サイズ
  hint: エージェント、ターミナル、tmux のタブに使われます。
  configured: config.yaml で設定されています
en:
  baseFontSize: Base font size
  baseHint: Scales the text of the whole page. Terminals have their own setting below.
  terminalFontSize: Terminal font size
  hint: Applies to the Agent, Terminal and tmux tabs.
  configured: Set in config.yaml
</i18n>
