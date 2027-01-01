/** Settings from the configuration file, which the server fills in. */
export const useConfigFile = () => useState<ConfigFile>('configFile', () => ({ agentBar: {}, sessionTitle: {}, shortcuts: {}, tabs: {}, terminal: {} }))
