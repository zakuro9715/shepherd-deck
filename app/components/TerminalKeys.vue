<template>
  <!-- The buttons leave the focus where it is, so that the keyboard of the device stays as it is. -->
  <div v-if="mobile" class="d-flex flex-0-0 justify-end ga-2 pa-2 border-t" @mousedown.prevent>
    <v-btn
      class="me-auto"
      prepend-icon="mdi-keyboard-tab"
      text="Tab"
      :title="t('tabTitle')"
      variant="tonal"
      @click="press('\t')"
    />

    <v-btn
      color="error"
      prepend-icon="mdi-stop"
      :text="t('stop')"
      :title="t('stopTitle')"
      variant="tonal"
      @click="press('\u0003')"
    />

    <v-btn
      color="primary"
      prepend-icon="mdi-send"
      :text="t('send')"
      :title="t('sendTitle')"
      variant="tonal"
      @click="press('\r')"
    />
  </div>
</template>

<script setup lang="ts">
  const props = defineProps<{
    /** Element that the terminal is in */
    container: HTMLElement | null
  }>()
  const emit = defineEmits<{ press: [key: string] }>()

  const { mobile } = useDisplay()

  /** Word that the keyboard holds back until it is complete */
  let word = ''
  watch(() => props.container, (container, _, onCleanup) => {
    if (!container) return
    const update = (event: CompositionEvent) => {
      word = event.type === 'compositionupdate' ? event.data : ''
    }
    container.addEventListener('compositionupdate', update)
    container.addEventListener('compositionend', update)
    onCleanup(() => {
      container.removeEventListener('compositionupdate', update)
      container.removeEventListener('compositionend', update)
    })
  }, { immediate: true })

  function press (key: string) {
    const held = word
    const input = document.activeElement
    if (!held || !(input instanceof HTMLElement) || !props.container?.contains(input)) {
      emit('press', key)
      return
    }
    // Losing the focus ends the word, but xterm drops it then.
    input.blur()
    input.focus()
    emit('press', held)
    // Agents take text that arrives together with Enter for a paste.
    setTimeout(() => emit('press', key), 50)
  }

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  tabTitle: Tab キーを送信
  stop: 停止
  stopTitle: 停止 (Ctrl+C)
  send: 送信
  sendTitle: 送信 (Enter)
en:
  tabTitle: Send the Tab key
  stop: Stop
  stopTitle: Stop (Ctrl+C)
  send: Send
  sendTitle: Send (Enter)
</i18n>
