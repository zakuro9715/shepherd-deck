<template>
  <v-select
    class="mb-4"
    density="compact"
    :hint="t('hint')"
    :items="TAB_KINDS.map(kind => ({ title: t(kind), value: kind }))"
    :label="t('initialTab')"
    :model-value="initialTab"
    persistent-hint
    variant="outlined"
    @update:model-value="setInitialTab"
  />

  <v-checkbox
    class="mb-4"
    density="compact"
    :hint="t('withoutAgentHint')"
    :label="t('withoutAgent')"
    :model-value="withoutAgent"
    persistent-hint
    @update:model-value="setWithoutAgent(!!$event)"
  />
</template>

<script setup lang="ts">
  const { initialTab, setInitialTab } = useInitialTab()
  const { withoutAgent, setWithoutAgent } = useTmuxWithoutAgent()

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  initialTab: 最初に開くタブ
  hint: 次に開くセッションから使われます。新しく起動したエージェントは「エージェント」タブで開きます。
  withoutAgent: tmux タブにエージェントを表示しない
  withoutAgentHint: エージェントのセッションの代わりに、作業ディレクトリごとの専用セッションを開きます。
  conversation: 会話
  screen: エージェント
  terminal: ターミナル
  tmux: tmux
  git: Git
en:
  initialTab: Initial tab
  hint: Applies to sessions that you open from now on. Newly started agents open with the Agent tab.
  withoutAgent: Do not show the agent in tmux tabs
  withoutAgentHint: Opens a separate session for the working directory instead of the agent's session.
  conversation: Conversation
  screen: Agent
  terminal: Terminal
  tmux: tmux
  git: Git
</i18n>
