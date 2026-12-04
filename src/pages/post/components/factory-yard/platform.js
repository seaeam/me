import { yardText } from './i18n'

// The simulation receives the same inputs and publishes the same HUD state in
// a worker and in the standalone document. Only the host touches the page.
export let platform

export function configure(options) {
  const previous = new Map()

  platform = {
    ...options,
    text: (value, locale = platform.locale) => yardText(value, locale),
    update(key, value) {
      const signature =
        typeof value === 'object' ? JSON.stringify(value) : value

      if (previous.has(key) && previous.get(key) === signature) return

      previous.set(key, signature)
      options.present(key, value)
    },
  }
}
