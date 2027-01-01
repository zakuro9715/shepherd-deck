<template>
  <v-app>
    <v-app-bar density="compact" :title="t('title')">
      <template #prepend>
        <v-app-bar-nav-icon :aria-label="t('toggleList')" @click="listOpen = !listOpen" />
      </template>

      <template #append>
        <ConnectionStatus :error="error" :loaded="!!data" />
        <UsageSummary />
        <!-- Narrow screens have no room for it, and the bar with the agents shows their status too. -->
        <AgentStatusSummary v-if="data && !xs" :agents="data.agents" />

        <StartAgentDialog size="default" @started="select($event)" />

        <ConsoleDialog />

        <SettingsDialog>
          <LanguageSettings />
          <BarSettings />
          <TabSettings />
          <FontSettings />
          <ShortcutSettings />
          <ConfigEditor />
        </SettingsDialog>

        <v-btn
          :aria-label="t('toggleTheme')"
          icon="mdi-theme-light-dark"
          @click="$vuetify.theme.cycle()"
        />
      </template>
    </v-app-bar>

    <!-- Before the page, so that it spans the window below the list and the sessions. -->
    <AgentBar
      v-if="data?.agents.length"
      :agents="data.agents"
      :open-keys="openKeys"
      :selected-key="selectedKey"
      @select="select"
      @select-shortcut="selectShortcut"
      @toggle-all="toggleAll"
    />

    <v-main scrollable>
      <nuxt-page />
    </v-main>
  </v-app>
</template>

<script setup lang="ts">
  const { baseURL } = useRuntimeConfig().app
  const { baseFontSize } = useBaseFontSize()
  useHead({
    // Nearly all sizes of text are in rem.
    htmlAttrs: { style: () => `font-size: ${baseFontSize.value}px` },
    // The keyboard of phones takes its space from the page, instead of covering the bottom of it.
    meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1, interactive-widget=resizes-content' }],
    link: [
      { rel: 'manifest', href: `${baseURL}manifest.webmanifest` },
      { rel: 'apple-touch-icon', href: `${baseURL}icons/icon-192.png` },
    ],
  })

  const { xs } = useDisplay()
  const listOpen = useAgentListOpen()
  const { data, error } = provideAgents()
  const { selectedKey, openKeys, select, toggleAll } = usePanes()

  async function selectShortcut (key: string) {
    const focused = document.activeElement
    await select(key)
    await nextTick()

    if (selectedKey.value !== key || (document.activeElement !== focused && document.activeElement !== document.body)) return
    document.querySelector<HTMLElement>(`[data-session-key="${CSS.escape(key)}"]`)?.focus()
  }

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  title: Agents Dashboard
  toggleTheme: テーマを切り替え
  toggleList: 一覧の表示を切り替え
en:
  title: Agents Dashboard
  toggleTheme: Toggle theme
  toggleList: Toggle agent list
</i18n>
