<template>
  <v-select
    class="mb-4"
    density="compact"
    :disabled="shownTabsConfigured"
    :hint="shownTabsConfigured ? t('configured') : t('shownTabsHint')"
    :items="kindItems(TAB_KINDS)"
    :label="t('shownTabs')"
    :model-value="shownTabs"
    multiple
    persistent-hint
    variant="outlined"
    @update:model-value="setShownTabs"
  />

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
  const { shownTabs, isConfigured: shownTabsConfigured, setShownTabs } = useShownTabs()
  const { initialTab, isConfigured: initialTabConfigured, setInitialTab } = useInitialTab()
  const { withoutAgent, isConfigured: withoutAgentConfigured, setWithoutAgent } = useTmuxWithoutAgent()

  const { t } = useI18n({ useScope: 'local' })
  const kindItems = (kinds: readonly TabKind[]) => kinds.map(kind => ({ title: t(kind), value: kind }))
</script>

<i18n lang="yaml">
ja:
  shownTabs: 初期タブ
  shownTabsHint: すべてのセッションに最初から表示します。ほかのタブは「＋」から追加できます。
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
en:
  shownTabs: Default tabs
  shownTabsHint: Every session shows these from the start. Others can be added with “+”.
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
</i18n>
