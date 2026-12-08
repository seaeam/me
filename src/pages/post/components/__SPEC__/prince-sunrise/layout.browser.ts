// Run on the article after resizing. Layout should be current before the next paint.
export function checkSunriseViewport() {
  const art = document.querySelector<HTMLElement>('.prince-art')!

  const layer = (name: string) =>
    art.querySelector<HTMLCanvasElement>(`canvas[data-layer="${name}"]`)!

  const stage = art.getBoundingClientRect()
  const viewport = document.documentElement
  const nav = document.querySelector('.site-header')!.getBoundingClientRect()

  if (
    Math.abs(stage.top - nav.bottom) > 1 ||
    Math.abs(stage.height + nav.height - viewport.clientHeight) > 1 ||
    Math.abs(stage.left) > 1 ||
    Math.abs(stage.width - viewport.clientWidth) > 1
  )
    throw new Error(
      'The navigation and opening must occupy exactly one viewport',
    )

  if (!getComputedStyle(art).maskImage.includes('linear-gradient'))
    throw new Error('The full scene must fade into the background at its foot')

  const world = layer('world')
  const body = world.getBoundingClientRect()
  const sun = layer('sun').getBoundingClientRect()
  const plane = layer('plane').getBoundingClientRect()
  const garden = layer('garden').getBoundingClientRect()

  if (Math.abs(body.width / body.height - world.width / world.height) > 0.01)
    throw new Error('The asteroid is stretched')
  if (Math.abs(sun.width - sun.height) > 1)
    throw new Error('The sun is stretched')
  if (plane.bottom >= sun.top + sun.height * 0.576)
    throw new Error('The biplane crosses the cloud horizon')
  if (
    Math.abs(garden.right - stage.right) > 1 ||
    Math.abs(garden.bottom - stage.bottom) > 1
  )
    throw new Error('The meadow has slipped out of the foreground')
}
