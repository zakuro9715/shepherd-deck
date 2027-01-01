export const BASE_FONT_SIZES = [12, 13, 14, 15, 16, 17, 18, 20, 22, 24]
const DEFAULT_SIZE = 16

/** Size that the text of the page is relative to, in pixels. Terminals have their own. */
export function useBaseFontSize () {
  const { value, isConfigured, set: setBaseFontSize } = useSetting('baseFontSize', DEFAULT_SIZE, config => config.baseFontSize)
  // The configuration file is checked already and allows more sizes.
  const baseFontSize = computed(() => isConfigured.value || BASE_FONT_SIZES.includes(value.value) ? value.value : DEFAULT_SIZE)

  return { baseFontSize, isConfigured, setBaseFontSize }
}
