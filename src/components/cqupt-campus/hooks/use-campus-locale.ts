import { computed, onScopeDispose, ref, watch } from 'vue'
import { yardText } from '@/pages/post/components/factory-yard/i18n/index'
import type { Locale, Words } from '../page-types'

export function useCampusLocale(query: URLSearchParams) {
  const documentLocale = document.documentElement.lang
  const documentTitle = document.title
  const lang = ref<Locale>(query.get('lang') === 'en' ? 'en' : 'zh')
  const zh = computed(() => lang.value === 'zh')
  const words: Words = (cn, en) => (zh.value ? cn : en)
  const control = (english: string): string => yardText(english, lang.value)

  const title = computed(() =>
    words(
      '重庆邮电大学',
      'Chongqing University of Posts and Telecommunications',
    ),
  )

  function floorLabel(n: number) {
    return words('第 ' + n + ' 层', n + 'F')
  }

  function receiveLocale(event: MessageEvent<unknown>) {
    const message = event.data

    if (
      typeof message !== 'object' ||
      !message ||
      !('type' in message) ||
      !('locale' in message)
    )
      return

    const { type, locale } = message

    if (
      event.origin === location.origin &&
      event.source === window.parent &&
      type === 'campus-locale' &&
      (locale === 'en' || locale === 'zh')
    )
      lang.value = locale
  }

  watch(
    lang,
    () => {
      document.documentElement.lang = zh.value ? 'zh-CN' : 'en'
      document.title = title.value
    },
    { immediate: true },
  )
  window.addEventListener('message', receiveLocale)
  onScopeDispose(() => {
    window.removeEventListener('message', receiveLocale)
    if (document.documentElement.lang === (zh.value ? 'zh-CN' : 'en'))
      document.documentElement.lang = documentLocale
    if (document.title === title.value) document.title = documentTitle
  })

  return { lang, words, zh, control, floorLabel }
}

export type CampusLocale = ReturnType<typeof useCampusLocale>
