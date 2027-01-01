export default defineNuxtPlugin(() => {
  const config = useRequestEvent()?.context.configFile
  if (config) {useConfigFile().value = config}
})
