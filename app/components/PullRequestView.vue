<template>
  <v-sheet class="overflow-y-auto pa-4" color="transparent">
    <v-progress-linear v-if="!data && !error" indeterminate />

    <v-alert
      v-if="error"
      class="mb-4"
      density="compact"
      :text="t('loadError')"
      type="error"
      variant="tonal"
    />

    <template v-if="data && 'failure' in data">
      <v-alert v-if="data.failure === 'not-installed'" :text="t('notInstalled')" type="info" variant="tonal" />

      <v-alert v-else :title="t('failed')" type="warning" variant="tonal">
        <pre class="text-body-small whitespace-pre-wrap wrap-anywhere">{{ data.message }}</pre>
      </v-alert>
    </template>

    <v-empty-state v-else-if="data && !pullRequest" icon="mdi-source-pull" :title="t('none')" />

    <template v-else-if="pullRequest">
      <h2 class="text-title-large text-break">
        {{ pullRequest.title }} <span class="text-medium-emphasis">#{{ pullRequest.number }}</span>
      </h2>

      <div class="d-flex flex-wrap align-center ga-2 mt-2">
        <v-chip
          :color="STATES[pullRequest.state].color"
          :prepend-icon="STATES[pullRequest.state].icon"
          size="small"
          :text="t(`state.${pullRequest.state}`)"
        />

        <v-chip
          v-if="pullRequest.review"
          :color="REVIEW_COLORS[pullRequest.review]"
          size="small"
          :text="t(`review.${pullRequest.review}`)"
        />

        <v-chip
          v-if="pullRequest.conflict"
          color="error"
          prepend-icon="mdi-alert"
          size="small"
          :text="t('conflict')"
        />

        <v-btn
          append-icon="mdi-open-in-new"
          class="ms-auto"
          :href="pullRequest.url"
          rel="noopener"
          size="small"
          target="_blank"
          :text="t('open')"
          variant="tonal"
        />
      </div>

      <p class="text-body-medium text-medium-emphasis text-break mt-2">
        {{ pullRequest.author }} · <code>{{ pullRequest.head }}</code> → <code>{{ pullRequest.base }}</code>
      </p>

      <p class="text-body-medium text-medium-emphasis">
        {{ t('files', { count: pullRequest.changedFiles }) }}
        <span class="text-success">+{{ pullRequest.additions }}</span>
        <span class="text-error ms-1">−{{ pullRequest.deletions }}</span>
        · {{ t('updated', { time: new Date(pullRequest.updatedAt).toLocaleString(locale) }) }}
      </p>

      <template v-if="pullRequest.checks.length > 0">
        <h3 class="text-title-medium mt-4">{{ t('checks') }}</h3>

        <v-list class="pa-0" color="transparent" density="compact">
          <v-list-item
            v-for="(check, index) in pullRequest.checks"
            :key="index"
            :href="check.url ?? undefined"
            rel="noopener"
            :subtitle="t(`check.${check.state}`)"
            target="_blank"
            :title="check.name"
            :value="index"
          >
            <template #prepend>
              <v-icon :color="CHECKS[check.state].color" :icon="CHECKS[check.state].icon" size="20" />
            </template>
          </v-list-item>
        </v-list>
      </template>

      <v-divider class="my-4" />
      <MarkdownText v-if="pullRequest.body.trim()" :text="pullRequest.body" />
      <p v-else class="text-medium-emphasis">{{ t('noBody') }}</p>
    </template>
  </v-sheet>
</template>

<script setup lang="ts">
  const STATES: Record<PullRequest['state'], { color?: string, icon: string }> = {
    open: { color: 'success', icon: 'mdi-source-pull' },
    draft: { icon: 'mdi-file-edit-outline' },
    merged: { color: 'purple', icon: 'mdi-source-merge' },
    closed: { color: 'error', icon: 'mdi-close' },
  }
  const REVIEW_COLORS: Record<NonNullable<PullRequest['review']>, string> = {
    'approved': 'success', 'changes-requested': 'error', 'required': 'warning',
  }
  const CHECKS: Record<CheckState, { color?: string, icon: string }> = {
    success: { color: 'success', icon: 'mdi-check-circle-outline' },
    failure: { color: 'error', icon: 'mdi-close-circle-outline' },
    pending: { color: 'warning', icon: 'mdi-progress-clock' },
    skipped: { icon: 'mdi-minus-circle-outline' },
  }

  const props = defineProps<{ sessionKey: string, visible: boolean }>()

  // Each request goes to GitHub, which limits them.
  const { data, error } = usePolling(
    () => $fetch<PullRequestResponse>(`${agentUrl(props.sessionKey)}/pull-request`), 30_000, () => props.visible)
  const pullRequest = computed(() => data.value && 'pullRequest' in data.value ? data.value.pullRequest : null)

  const { t, locale } = useI18n({ useScope: 'local' })
</script>

<i18n lang="yaml">
ja:
  loadError: プルリクエストを取得できませんでした。再試行しています。
  notInstalled: プルリクエストの表示には GitHub CLI (gh) が必要です
  failed: GitHub CLI で取得できませんでした
  none: このブランチのプルリクエストはありません
  open: GitHub で開く
  conflict: コンフリクトあり
  files: '{count} ファイル'
  updated: '{time} 更新'
  checks: チェック
  noBody: 説明はありません
  state:
    open: オープン
    draft: 下書き
    merged: マージ済み
    closed: クローズ
  review:
    approved: 承認済み
    changes-requested: 変更の依頼あり
    required: レビュー待ち
  check:
    success: 成功
    failure: 失敗
    pending: 実行中
    skipped: スキップ
en:
  loadError: Could not load the pull request. Retrying.
  notInstalled: Showing pull requests needs the GitHub CLI (gh)
  failed: The GitHub CLI could not load it
  none: This branch has no pull request
  open: Open on GitHub
  conflict: Conflicts
  files: '{count} files'
  updated: 'updated {time}'
  checks: Checks
  noBody: No description
  state:
    open: Open
    draft: Draft
    merged: Merged
    closed: Closed
  review:
    approved: Approved
    changes-requested: Changes requested
    required: Review required
  check:
    success: Passed
    failure: Failed
    pending: Running
    skipped: Skipped
</i18n>
