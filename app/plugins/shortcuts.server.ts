export default defineNuxtPlugin(() => {
  useConfiguredShortcuts().value = useRequestEvent()?.context.shortcuts ?? {}
})
