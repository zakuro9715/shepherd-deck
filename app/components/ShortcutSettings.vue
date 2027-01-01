<template>
  <section :aria-label="t('title')">
    <h2 class="text-subtitle-1 mb-2">{{ t('title') }}</h2>

    <div v-for="setting in settings" :key="setting.label" class="mb-4">
      <p class="mb-2">{{ t(setting.label) }}</p>

      <v-btn
        :aria-label="t(setting.label)"
        :disabled="setting.isConfigured"
        :text="recording === setting.label ? t('recording') : setting.shortcut || t('disabled')"
        variant="outlined"
        @blur="recording = null"
        @click="recording = recording === setting.label ? null : setting.label"
        @keydown.capture="record($event, setting)"
      />

      <p v-if="setting.isConfigured" class="mt-2 text-medium-emphasis">{{ t('configured') }}</p>

      <div v-else class="d-flex flex-wrap ga-2 mt-2">
        <v-btn :disabled="setting.shortcut === setting.defaultShortcut" :text="t('reset')" variant="text" @click="setting.setShortcut(setting.defaultShortcut)" />
        <v-btn :disabled="!setting.shortcut" :text="t('disable')" variant="text" @click="setting.setShortcut('')" />
      </div>
    </div>

    <p>{{ t('hint') }}</p>
  </section>
</template>

<script setup lang="ts">
  const settings = reactive([
    { label: 'nextTab', ...useSessionShortcut('sessionTabShortcut') },
    { label: 'previousTab', ...useSessionShortcut('previousTabShortcut') },
    { label: 'addTab', ...useSessionShortcut('addTabShortcut') },
    { label: 'nextSession', ...useSessionShortcut('nextSessionShortcut') },
    { label: 'previousSession', ...useSessionShortcut('previousSessionShortcut') },
  ])
  const { t } = useI18n({ useScope: 'local' })
  const recording = ref<string | null>(null)

  function record (event: KeyboardEvent, setting: typeof settings[number]) {
    if (recording.value !== setting.label) return
    event.preventDefault()
    event.stopPropagation()

    if (event.key === 'Escape') {
      recording.value = null
      return
    }

    const key = sessionShortcutKey(event)
    if (!key || event.repeat) return
    setting.setShortcut(key)
    recording.value = null
  }
</script>

<i18n lang="yaml">
ja:
  title: キー設定
  nextTab: セッション内の次のタブに切り替え
  previousTab: セッション内の前のタブに切り替え
  addTab: タブの追加メニューを開く
  nextSession: 同じグループ内の次のセッションに切り替え
  previousSession: 同じグループ内の前のセッションに切り替え
  recording: キーを押してください
  configured: config.yaml で設定されています
  hint: キーを変更するにはボタンを押してからキーを入力します。文字キーは Ctrl、Alt、Meta のいずれかと組み合わせてください。Esc で入力をキャンセルできます。
  disabled: 無効
  disable: 無効にする
  reset: 既定値に戻す
en:
  title: Keyboard shortcuts
  nextTab: Switch to the next session tab
  previousTab: Switch to the previous session tab
  addTab: Open the menu to add a tab
  nextSession: Switch to the next session in the same group
  previousSession: Switch to the previous session in the same group
  recording: Press a key
  configured: Set in config.yaml
  hint: Select the button and press a key to change the shortcut. Combine character keys with Ctrl, Alt, or Meta. Press Esc to cancel.
  disabled: Disabled
  disable: Disable
  reset: Restore default
</i18n>
