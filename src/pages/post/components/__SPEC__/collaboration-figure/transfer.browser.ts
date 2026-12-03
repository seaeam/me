// 在协同文章的英文实页上运行。通过点击取样，验证图中的实际移动。
const delay = (ms: number) => new Promise((done) => setTimeout(done, ms))

function diagram(name: string) {
  return document.querySelector<HTMLElement>(`figure[data-diagram="${name}"]`)!
}

async function press(root: HTMLElement, label: string) {
  root
    .querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
    .click()
  await Promise.resolve()
}

export async function checkInboxCaretTravel() {
  const root = diagram('inbox-handoff')
  const buttons = root.querySelectorAll<HTMLButtonElement>('ol button')

  buttons[2].click()
  await delay(500)

  const marker = root.querySelector<HTMLElement>('.caret')

  if (!marker) throw new Error('The saved caret must stay on the field')

  const start = marker.getBoundingClientRect().left

  buttons[3].click()
  await delay(80)

  const mid = marker.getBoundingClientRect().left

  await delay(450)

  const end = marker.getBoundingClientRect().left

  if (!(start + 1 < mid && mid + 1 < end))
    throw new Error('The caret must visibly travel from its saved offset')

  buttons[0].click()
}

export async function checkCarriedWord() {
  const root = diagram('concurrent-names')

  await press(root, 'Reset')
  await press(root, 'Prepend “Store”')

  const packet = root.querySelector<HTMLElement>('.message-packet')!

  if (!packet.textContent?.includes('Store'))
    throw new Error('The moving packet must carry the actual inserted word')

  await press(root, 'Send to collaborator')
  await delay(500)

  if (!packet.textContent?.includes('Store'))
    throw new Error('The word must remain visible at the receiving end')

  await press(root, 'Reset')
}

export async function checkRestoredSource() {
  const root = diagram('rejoin-session')
  const replay = root.querySelector('button')!
  const [live, saved] = root.querySelectorAll('output')

  const positions = () =>
    [live, saved].map((word) => word.getBoundingClientRect().top)

  const start = positions()
  const height = root.getBoundingClientRect().height

  function checkPositions() {
    if (
      positions().some((y, i) => Math.abs(y - start[i]) > 1) ||
      Math.abs(root.getBoundingClientRect().height - height) > 1
    )
      throw new Error('A change of status moved the comparison')
  }

  replay.click()
  await delay(420)
  if (live.textContent || saved.textContent)
    throw new Error('Both returning hosts should start with an empty fragment')

  checkPositions()
  await delay(670)
  if (!live.querySelector('strong') || saved.textContent)
    throw new Error('Only the online copy should have returned')

  checkPositions()
  await delay(800)
  if (saved.textContent !== live.textContent || saved.querySelector('strong'))
    throw new Error(
      'Both hosts must recover the same words, with different weights',
    )

  checkPositions()
}

export async function checkWritebackRuler() {
  const root = diagram('rich-text-mirror')

  await press(root, 'Replay')
  await press(root, 'Bold')
  await press(root, 'Deliver update')
  await delay(450)

  const head = root.querySelector<HTMLElement>('.read-head')!
  const start = head.getBoundingClientRect().x

  await press(root, '299 ms')
  await delay(65)

  const mid = head.getBoundingClientRect().x

  await delay(450)

  const end = head.getBoundingClientRect().x

  if (!(start + 1 < mid && mid + 1 < end))
    throw new Error('Jumping to the write boundary must move the ruler head')

  await press(root, 'Replay')
}
