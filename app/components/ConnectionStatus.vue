<template>
  <div class="d-flex align-center mx-2" role="status" :title="t(state)">
    <v-chip
      v-if="state === 'disconnected' && !xs"
      :color="STYLES[state].color"
      :prepend-icon="STYLES[state].icon"
      size="small"
      :text="t(state)"
      variant="tonal"
    />

    <template v-else>
      <v-icon :color="STYLES[state].color" :icon="STYLES[state].icon" size="20" />
      <span class="d-sr-only">{{ t(state) }}</span>
    </template>
  </div>
</template>

<script setup lang="ts">
  type ConnectionState = 'connecting' | 'connected' | 'disconnected'

  const STYLES: Record<ConnectionState, { color?: string, icon: string }> = {
    connecting: { icon: 'mdi-lan-pending' },
    connected: { color: 'success', icon: 'mdi-lan-connect' },
    disconnected: { color: 'error', icon: 'mdi-lan-disconnect' },
  }

  const props = defineProps<{
    /** Whether the server has responded before */
    loaded: boolean
    /** Error of the last request */
    error: unknown
  }>()

  const { xs } = useDisplay()

  const state = computed<ConnectionState>(() => {
    if (!props.error) return props.loaded ? 'connected' : 'connecting'
    // Other error responses come from the server itself, these from a proxy that cannot reach it.
    const { statusCode } = props.error as { statusCode?: number }
    return !statusCode || [502, 503, 504].includes(statusCode) ? 'disconnected' : 'connected'
  })

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  connecting: サーバーに接続中
  connected: サーバーに接続済み
  disconnected: サーバーに接続できません
en:
  connecting: Connecting to the server
  connected: Connected to the server
  disconnected: Cannot reach the server
</i18n>
