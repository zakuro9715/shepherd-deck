<template>
  <v-dialog v-model="open" max-width="520">
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        :aria-label="t('title')"
        icon="mdi-plus"
        :size="size"
        :title="t('title')"
        variant="text"
      />
    </template>

    <v-form @submit.prevent="submit">
      <v-card :title="t('title')">
        <v-card-text>
          <v-select
            v-model="kind"
            :items="kinds"
            :label="t('kind')"
            variant="outlined"
          />

          <v-combobox
            v-model="cwd"
            class="directory"
            :error-messages="failure && !isWorktreeFailure ? t(`failure.${failure}`) : undefined"
            :hint="t('hint')"
            :items="directories"
            :label="t('directory')"
            persistent-hint
            variant="outlined"
            @update:model-value="failure = null"
          >
            <template #item="{ props: item, internalItem }">
              <v-list-item v-bind="item" :title="undefined">
                <AgentPath class="opacity-100" :path="internalItem.title" />
              </v-list-item>
            </template>
          </v-combobox>

          <v-checkbox
            v-model="inWorktree"
            class="mt-2"
            hide-details
            :label="t('worktree')"
            @update:model-value="failure = null"
          />

          <v-text-field
            v-if="inWorktree"
            v-model="branch"
            autocapitalize="off"
            autocomplete="off"
            autofocus
            :error-messages="failure === 'invalid-branch' ? t('failure.invalid-branch') : undefined"
            :hint="t('branchHint')"
            :label="t('branch')"
            persistent-hint
            spellcheck="false"
            variant="outlined"
            @update:model-value="failure = null"
          />

          <v-combobox
            v-if="inWorktree"
            v-model="location"
            class="mt-2"
            :error-messages="locationError"
            :hint="t('locationHint')"
            :items="WORKTREE_LOCATIONS"
            :label="t('location')"
            persistent-hint
            spellcheck="false"
            variant="outlined"
            @update:model-value="failure = null"
          />
        </v-card-text>

        <v-card-actions>
          <v-btn :text="t('cancel')" @click="open = false" />

          <v-btn
            color="primary"
            :disabled="!cwd || (inWorktree && !(branch.trim() && location?.trim()))"
            :loading="starting"
            :text="t('start')"
            type="submit"
            variant="tonal"
          />
        </v-card-actions>
      </v-card>
    </v-form>
  </v-dialog>
</template>

<script setup lang="ts">
  /** `size` is the one of the button that opens the dialog. */
  const { size = 'small' } = defineProps<{ size?: 'small' | 'default' }>()
  const emit = defineEmits<{ started: [key: string] }>()

  const open = ref(false)
  const kind = ref<AgentKind>('claude')
  const cwd = ref<string | null>(null)
  const inWorktree = ref(false)
  const branch = ref('')
  const location = ref<string | null>(WORKTREE_LOCATIONS[0])
  const kinds = Object.entries(AGENT_KINDS).map(([value, { label }]) => ({ value, title: label }))

  const { data } = useAgents()
  const directories = computed(() =>
    [...new Set(data.value?.agents.flatMap(agent => [agent.repository, agent.cwd]))].filter(Boolean).toSorted())

  const { selectedKey } = usePanes()
  const { starting, failure, failureDetail, start } = useStartAgent()
  const isWorktreeFailure = computed(() => !!failure.value && ['invalid-branch', 'invalid-location', 'worktree'].includes(failure.value))
  // Git's own message goes here too, as it is about the branch or the path.
  const locationError = computed(() => {
    if (failure.value !== 'invalid-location' && failure.value !== 'worktree') return undefined
    return [t(`failure.${failure.value}`), failureDetail.value].filter(Boolean).join(': ')
  })
  watch(open, () => {
    failure.value = null
    inWorktree.value = false
    branch.value = ''
    location.value = WORKTREE_LOCATIONS[0]
    if (open.value) cwd.value = data.value?.agents.find(agent => agentKey(agent) === selectedKey.value)?.cwd ?? cwd.value
  })

  async function submit () {
    if (!cwd.value) return
    const worktree = branch.value.trim()
    const place = location.value?.trim()
    if (inWorktree.value && !(worktree && place)) return
    const key = await start({ kind: kind.value, cwd: cwd.value, ...inWorktree.value && { worktree, location: place } })
    if (!key) return
    open.value = false
    emit('started', key)
  }

  const { t } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  title: エージェントを起動
  kind: エージェント
  directory: ディレクトリ
  hint: ダッシュボードのサーバーを止めると、ここで起動したエージェントも終了します
  worktree: 新しい worktree で起動
  branch: 新しいブランチ名
  branchHint: 選んだディレクトリの現在のコミットから作成します
  location: 作成場所
  locationHint: "相対パスはリポジトリのルートが基準です。{'{repository}'} はリポジトリ名、{'{branch}'} はブランチ名になります"
  cancel: キャンセル
  start: 起動
  failure:
    invalid-directory: ディレクトリが見つかりません。絶対パスで入力してください
    not-installed: このエージェントのコマンドが見つかりません
    running: このセッションは別の場所で動いています
    not-repository: Git リポジトリではないため、worktree を作成できません
    invalid-branch: ブランチ名として使えません
    invalid-location: 作成場所として使えません
    worktree: worktree を作成できませんでした
    failed: 起動できませんでした
en:
  title: Start an agent
  kind: Agent
  directory: Directory
  hint: Agents started here end when the server of the dashboard is stopped
  worktree: Start in a new worktree
  branch: Name of the new branch
  branchHint: Created from the current commit of the directory
  location: Location
  locationHint: "Relative paths start at the root of the repository. {'{repository}'} and {'{branch}'} stand for the names"
  cancel: Cancel
  start: Start
  failure:
    invalid-directory: Directory not found. Enter an absolute path
    not-installed: Could not find the command of this agent
    running: This session is running elsewhere
    not-repository: Not a Git repository, so no worktree can be created
    invalid-branch: Not a valid name for a branch
    invalid-location: Not a valid location
    worktree: Could not create the worktree
    failed: Could not start the agent
</i18n>

<style scoped>
/* Keeps the end of a long path while it is not edited, as in AgentPath. The marks keep slashes at the ends in place. */
.directory :deep(.v-combobox__selection-text) {
  direction: rtl;
  text-align: left;
}

.directory :deep(.v-combobox__selection-text)::before,
.directory :deep(.v-combobox__selection-text)::after {
  content: '\200E';
}
</style>
