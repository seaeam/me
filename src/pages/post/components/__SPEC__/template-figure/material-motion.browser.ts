// 在模板文章实页点击控件，比较纸面上的同一份材料在起点、中途和落位后的几何。
export async function checkMaterialMotion(kind: 'templates' | 'pipeline') {
  const figure = document.querySelector('[data-diagram="' + kind + '"]')!
  const pipeline = kind === 'pipeline'

  const material = figure.querySelector<HTMLElement>(
    pipeline ? '.process-project' : '.project-type',
  )

  if (!material) throw new Error('找不到从字段流入纸页的项目名称')

  const button = figure.querySelector<HTMLButtonElement>(
    pipeline ? '.feed-strip button' : '.figure-controls button:nth-child(2)',
  )!

  const start = material.getBoundingClientRect().left

  button.click()
  await new Promise((resolve) => setTimeout(resolve, 100))

  const middle = material.getBoundingClientRect().left

  await new Promise((resolve) => setTimeout(resolve, 600))

  const end = material.getBoundingClientRect().left

  const progress = (middle - start) / (end - start)

  if (!material.isConnected || !(progress > 0 && progress < 1))
    throw new Error('字段在起点与目标栏之间没有可见的中间位置')
}

export async function checkPrintedSkills() {
  const figure = document.querySelector('[data-diagram="pipeline"]')!

  figure
    .querySelectorAll<HTMLButtonElement>('.pipeline-steps button')[3]
    .click()
  await new Promise((resolve) => setTimeout(resolve, 650))

  const python = figure.querySelectorAll<HTMLElement>(
    '.original .proof-side span',
  )[1]

  const length = new Range()

  length.selectNodeContents(python)
  if (
    length.getClientRects().length !== 1 ||
    length.getBoundingClientRect().right >
      python.parentElement!.getBoundingClientRect().right
  )
    throw new Error('打印成品没有完整保留 Python 技能名称')
}

export async function checkMovingSkillInk() {
  const figure = document.querySelector('[data-diagram="templates"]')!

  figure
    .querySelectorAll<HTMLButtonElement>('.figure-controls button')[1]
    .click()
  await new Promise(requestAnimationFrame)

  const skill = figure.querySelector<HTMLElement>('.skills-block')!
  const motion = skill.getAnimations()[0]

  await motion.ready
  motion.pause()

  try {
    for (const time of [150, 200, 250, 300, 350]) {
      motion.currentTime = time

      const style = getComputedStyle(skill)
      const channel = (color: string) => Number(color.match(/\d+/)?.[0])

      if (Math.abs(channel(style.color) - channel(style.backgroundColor)) < 90)
        throw new Error('技能活字移过两栏之间时，字色和底色混成灰色')
    }
  } finally {
    motion.finish()
  }
}
