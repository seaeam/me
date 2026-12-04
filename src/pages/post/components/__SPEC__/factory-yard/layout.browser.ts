// Run on the article with a narrow viewport. Only the places list should scroll sideways.
export function checkYardViewport() {
  const frame = document.querySelector<HTMLIFrameElement>(
    '.yard-figure iframe',
  )!

  const doc = frame.contentDocument!
  const width = doc.documentElement.clientWidth
  const stage = doc.getElementById('stage')!.getBoundingClientRect()
  const places = doc.querySelector<HTMLElement>('.sites')!

  if (stage.right > width || doc.documentElement.scrollWidth > width + 1)
    throw new Error('The map extends beyond the embedded viewport')

  places.scrollLeft = places.scrollWidth

  const last = places.lastElementChild!.getBoundingClientRect()

  if (last.right > width + 1)
    throw new Error('The last place cannot be reached within the map')

  places.scrollLeft = 0
}
