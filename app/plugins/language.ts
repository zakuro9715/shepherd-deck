/** Applies the language setting before the page is rendered, and again when it changes. */
export default defineNuxtPlugin(async ({ $i18n }) => {
  const { language } = useLanguage()
  // From the server, so that both render the same. The module's own cookie would bring back the last choice instead.
  const browserLanguage = useState('browserLanguage', () => $i18n.getBrowserLocale() ?? $i18n.defaultLocale)
  const locale = computed(() => language.value === 'auto' ? browserLanguage.value as Language : language.value)

  useHead({ htmlAttrs: { lang: locale } })
  if (import.meta.client) {watch(locale, value => $i18n.setLocale(value))}
  await $i18n.setLocale(locale.value)
})
