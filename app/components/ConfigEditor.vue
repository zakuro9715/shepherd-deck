<template>
  <!-- Persistent, so that a click beside it does not drop the changes. -->
  <v-dialog v-model="open" max-width="720" persistent>
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        class="mt-4"
        prepend-icon="mdi-code-braces"
        :text="t('title')"
        variant="outlined"
      />
    </template>

    <v-form @submit.prevent="save">
      <v-card :subtitle="loaded?.path" :title="t('title')">
        <v-card-text>
          <v-textarea
            v-model="text"
            autocapitalize="off"
            autocomplete="off"
            class="config-text"
            :disabled="!loaded"
            :hint="t('hint')"
            :label="t('label')"
            :loading="loading"
            persistent-hint
            :placeholder="EXAMPLE"
            :readonly="saving"
            rows="16"
            spellcheck="false"
            variant="outlined"
            @keydown.ctrl.enter.prevent="save"
            @keydown.meta.enter.prevent="save"
            @update:model-value="failure = null"
          />

          <v-alert
            v-if="failure"
            class="mt-4"
            density="compact"
            :text="t(`failure.${failure.reason}`)"
            type="error"
            variant="tonal"
          >
            <pre v-for="problem in failure.problems" :key="problem" class="problem">{{ problem }}</pre>
          </v-alert>
        </v-card-text>

        <v-card-actions>
          <v-btn v-if="!loaded || failure?.reason === 'changed'" :loading="loading" :text="t('reload')" @click="load" />
          <v-spacer />
          <v-btn :text="t('cancel')" @click="open = false" />

          <v-btn
            color="primary"
            :disabled="!loaded || text === loaded.text"
            :loading="saving"
            :text="t('save')"
            type="submit"
            variant="tonal"
          />
        </v-card-actions>
      </v-card>
    </v-form>
  </v-dialog>
</template>

<script setup lang="ts">
  const EXAMPLE = `shortcuts:
  nextTab: Ctrl+Tab
tabs:
  default: [conversation, screen, git]
  initial: screen
terminal:
  fontSize: 14`

  const open = ref(false)
  const text = ref('')
  const loaded = ref<ConfigText | null>(null)
  const loading = ref(false)
  const saving = ref(false)
  const failure = ref<{ reason: ConfigFailure['reason'] | 'load', problems: string[] } | null>(null)
  const config = useConfigFile()

  watch(open, () => {
    if (open.value) load()
  })

  async function load () {
    loading.value = true
    loaded.value = null
    failure.value = null
    try {
      loaded.value = await $fetch<ConfigText>('/api/config')
      text.value = loaded.value.text
    } catch {
      failure.value = { reason: 'load', problems: [] }
    } finally {
      loading.value = false
    }
  }

  async function save () {
    if (saving.value || !loaded.value || text.value === loaded.value.text) return
    saving.value = true
    failure.value = null
    try {
      config.value = await $fetch<ConfigFile>('/api/config', { method: 'PUT', body: { text: text.value, previous: loaded.value.text } })
      open.value = false
    } catch (error) {
      failure.value = (error as { data?: { data?: ConfigFailure } }).data?.data ?? { reason: 'failed', problems: [] }
    } finally {
      saving.value = false
    }
  }

  const { t } = useI18n({ useScope: 'local' })
</script>

<style scoped>
  .config-text :deep(textarea) {
    font-family: "Roboto Mono", monospace;
    white-space: pre;
    overflow-x: auto;
  }

  .problem {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>

<i18n lang="yaml">
ja:
  title: config.yaml を編集
  label: YAML
  hint: ここで指定した項目は、ブラウザの設定より優先されます。保存するとこのページにすぐ反映されます。
  reload: 読み込み直す
  cancel: キャンセル
  save: 保存
  failure:
    load: ファイルを読み込めませんでした
    invalid: 内容に誤りがあるため、保存していません
    changed: 開いた後にファイルが変更されたため、保存していません。読み込み直すと、ここでの編集内容は失われます
    failed: 保存できませんでした
en:
  title: Edit config.yaml
  label: YAML
  hint: Takes precedence over the settings in the browser. Saving applies it to this page at once.
  reload: Load again
  cancel: Cancel
  save: Save
  failure:
    load: Could not load the file
    invalid: Not saved, as there are mistakes
    changed: Not saved, as the file has changed since you opened it. Loading it again drops your changes here
    failed: Could not save the file
</i18n>
