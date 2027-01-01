<template>
  <v-dialog v-model="open" max-width="960" scrollable>
    <template #activator="{ props: activator }">
      <v-btn v-bind="activator" :aria-label="t('title')" icon="mdi-text-box-outline" :title="t('title')" />
    </template>

    <v-card :title="t('title')">
      <v-card-text class="px-2">
        <p v-if="entries.length === 0" class="px-2">{{ t('empty') }}</p>

        <div
          v-for="{ id, level, time, text } in entries"
          :key="id"
          class="border-b px-2 py-1 font-mono text-xs whitespace-pre-wrap wrap-anywhere"
          :class="COLORS[level]"
        >
          <span class="opacity-60">{{ new Date(time).toLocaleTimeString(locale) }} {{ level }}</span>
          {{ text }}
        </div>
      </v-card-text>

      <v-card-actions>
        <v-btn :disabled="entries.length === 0" :text="t('clear')" @click="clear" />
        <v-btn :disabled="entries.length === 0" :text="copied ? t('copied') : t('copy')" @click="copy" />
        <v-spacer />
        <v-btn :text="t('close')" @click="open = false" />
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  const COLORS: Partial<Record<ConsoleLevel, string>> = { warn: 'text-warning', error: 'text-error' }

  const open = ref(false)
  const { entries, clear } = useConsoleLog()

  const copied = ref(false)
  watch([open, entries], () => {
    copied.value = false
  })

  async function copy () {
    await navigator.clipboard.writeText(entries.value.map(({ level, time, text }) => `${new Date(time).toISOString()} ${level} ${text}`).join('\n'))
    copied.value = true
  }

  const { t, locale } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  title: コンソールの出力
  empty: 出力はありません
  clear: 消去
  copy: コピー
  copied: コピーしました
  close: 閉じる
en:
  title: Console output
  empty: No output
  clear: Clear
  copy: Copy
  copied: Copied
  close: Close
</i18n>
