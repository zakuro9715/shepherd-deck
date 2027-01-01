<template>
  <section :aria-label="t('shownTabs')" class="mb-4">
    <h2 class="text-subtitle-1">{{ t('shownTabs') }}</h2>

    <div v-for="(kind, index) in orderedKinds" :key="kind" class="d-flex align-center">
      <v-checkbox
        density="compact"
        :disabled="shownTabsConfigured || (shownTabs.length === 1 && shownTabs[0] === kind)"
        hide-details
        :label="t(kind)"
        :model-value="shownTabs.includes(kind)"
        @update:model-value="setShown(kind, !!$event)"
      />

      <v-btn
        :aria-label="t('moveUp', { tab: t(kind) })"
        :disabled="shownTabsConfigured || index === 0"
        icon="mdi-arrow-up"
        size="small"
        :title="t('moveUp', { tab: t(kind) })"
        variant="text"
        @click="move(kind, -1)"
      />

      <v-btn
        :aria-label="t('moveDown', { tab: t(kind) })"
        :disabled="shownTabsConfigured || index === orderedKinds.length - 1"
        icon="mdi-arrow-down"
        size="small"
        :title="t('moveDown', { tab: t(kind) })"
        variant="text"
        @click="move(kind, 1)"
      />
    </div>

    <p class="text-caption text-medium-emphasis">{{ shownTabsConfigured ? t('configured') : t('shownTabsHint') }}</p>
  </section>

  <v-select
    class="mb-4"
    density="compact"
    :disabled="initialTabConfigured"
    :hint="initialTabConfigured ? t('configured') : t('hint')"
    :items="kindItems(shownTabs)"
    :label="t('initialTab')"
    :model-value="initialTab"
    persistent-hint
    variant="outlined"
    @update:model-value="setInitialTab"
  />

  <v-checkbox
    class="mb-4"
    density="compact"
    :disabled="withoutAgentConfigured"
    :hint="withoutAgentConfigured ? t('configured') : t('withoutAgentHint')"
    :label="t('withoutAgent')"
    :model-value="withoutAgent"
    persistent-hint
    @update:model-value="setWithoutAgent(!!$event)"
  />
</template>

<script setup lang="ts">
  const { shownTabs, orderedKinds, isConfigured: shownTabsConfigured, setShown, move } = useShownTabs()
  const { initialTab, isConfigured: initialTabConfigured, setInitialTab } = useInitialTab()
  const { withoutAgent, isConfigured: withoutAgentConfigured, setWithoutAgent } = useTmuxWithoutAgent()

  const { t } = useI18n({ useScope: 'local' })
  const kindItems = (kinds: readonly TabKind[]) => kinds.map(kind => ({ title: t(kind), value: kind }))
</script>

<i18n lang="yaml">
ja:
  shownTabs: 初期タブ
  shownTabsHint: すべてのセッションに、この順序で最初から表示します。ほかのタブは「＋」から追加できます。
  moveUp: 「{tab}」を上に移動
  moveDown: 「{tab}」を下に移動
  initialTab: 最初に開くタブ
  hint: 次に開くセッションから使われます。新しく起動したエージェントは「エージェント」タブで開きます。
  withoutAgent: tmux タブにエージェントを表示しない
  withoutAgentHint: エージェントのセッションの代わりに、作業ディレクトリごとの専用セッションを開きます。
  configured: config.yaml で設定されています
  conversation: 会話
  screen: エージェント
  terminal: ターミナル
  tmux: tmux
  git: Git
  pr: PR
en:
  shownTabs: Default tabs
  shownTabsHint: Every session shows these from the start, in this order. Others can be added with “+”.
  moveUp: Move {tab} up
  moveDown: Move {tab} down
  initialTab: Initial tab
  hint: Applies to sessions that you open from now on. Newly started agents open with the Agent tab.
  withoutAgent: Do not show the agent in tmux tabs
  withoutAgentHint: Opens a separate session for the working directory instead of the agent's session.
  configured: Set in config.yaml
  conversation: Conversation
  screen: Agent
  terminal: Terminal
  tmux: tmux
  git: Git
  pr: PR
</i18n>
