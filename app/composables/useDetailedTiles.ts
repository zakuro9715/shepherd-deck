/** Whether the tiles of the agents have three lines instead of two. All lists share this. */
export function useDetailedTiles () {
  // A cookie, so that the server already renders the right height.
  const saved = useCookie<boolean>('detailedTiles', { default: () => false, maxAge: 365 * 24 * 60 * 60, sameSite: 'strict' })
  const detailed = useState('detailedTiles', () => saved.value)

  function toggle () {
    detailed.value = !detailed.value
    saved.value = detailed.value
  }

  return { detailed, toggle }
}
