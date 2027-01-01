<template>
  <v-select
    class="mb-4"
    density="compact"
    :disabled="isConfigured"
    :hint="isConfigured ? t('configured') : undefined"
    :items="[{ title: t('auto'), value: 'auto' }, ...LANGUAGES.map(value => ({ title: NAMES[value], value }))]"
    :label="t('language')"
    :model-value="language"
    persistent-hint
    variant="outlined"
    @update:model-value="setLanguage"
  />
</template>

<script setup lang="ts">
  // In their own language, to be found by those who cannot read the current one.
  const NAMES: Record<Language, string> = { ja: '日本語', en: 'English' }
  const { language, isConfigured, setLanguage } = useLanguage()

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  language: 言語 (Language)
  auto: ブラウザに合わせる
  configured: config.yaml で設定されています
en:
  language: Language
  auto: Same as the browser
  configured: Set in config.yaml
</i18n>
