import type { ObjectDirective } from 'vue'

function openImage(event: MouseEvent) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey ||
    !(event.target instanceof Element)
  )
    return

  const link = event.target.closest<HTMLAnchorElement>('a[href]')
  const photo = link?.querySelector<HTMLImageElement>(':scope > img:only-child')

  if (!link || !photo || link.href !== photo.src) return

  const dialog = document.createElement('dialog')

  if (!dialog.showModal) return

  event.preventDefault()

  const close = document.createElement('button')
  const caption = document.createElement('span')

  const label =
    link.closest('[lang]')?.getAttribute('lang') === 'en'
      ? 'Close image'
      : '关闭图片'

  dialog.className = 'article-image-dialog'
  dialog.setAttribute('aria-label', photo.alt || label)
  close.type = 'button'
  close.setAttribute('aria-label', label)
  caption.textContent = photo.alt
  close.append(photo.cloneNode(), caption)
  dialog.append(close)

  const article = event.currentTarget as HTMLElement

  article.append(dialog)
  close.addEventListener('click', () => dialog.close())
  dialog.addEventListener(
    'close',
    () => {
      dialog.remove()
      link.focus({ preventScroll: true })
    },
    { once: true },
  )
  dialog.showModal()
}

export const vArticleImages: ObjectDirective<HTMLElement> = {
  mounted(element) {
    element.addEventListener('click', openImage)
  },
  beforeUnmount(element) {
    element.removeEventListener('click', openImage)
  },
}
