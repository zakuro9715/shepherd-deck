/** Language of the page. `auto` follows the browser. */
export function useLanguage () {
  const { value, isConfigured, set: setLanguage } = useSetting<Language | 'auto'>('language', 'auto', config => config.language)
  const language = computed(() => LANGUAGES.find(language => language === value.value) ?? 'auto')

  return { language, isConfigured, setLanguage }
}
