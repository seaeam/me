// 在启用动效的首页调用，按每颗键帽自己的起落时间测量实际位置。
export function checkKeycapPlacement() {
  const keyboard = document.querySelector<HTMLElement>('.product-keyboard')!
  const sample = keyboard.cloneNode(true) as HTMLElement

  keyboard.after(sample)

  try {
    const tracks = [...sample.querySelectorAll<HTMLElement>('a, button')].map(
      (cap) => {
        const motions = cap.getAnimations()

        const drop = motions.find(
          (motion) =>
            motion instanceof CSSAnimation &&
            motion.animationName === 'keycap-seat',
        )!

        const timing = drop.effect!.getComputedTiming()

        for (const motion of motions) motion.pause()

        function poseAt(time: number) {
          for (const motion of motions) motion.currentTime = time

          const style = getComputedStyle(cap)
          const face = cap.getBoundingClientRect()
          const socket = cap.parentElement!.getBoundingClientRect()

          const matrix = new DOMMatrixReadOnly(
            style.transform === 'none' ? undefined : style.transform,
          )

          return {
            lift: socket.y + socket.height / 2 - (face.y + face.height / 2),
            x: face.x + face.width / 2 - (socket.x + socket.width / 2),
            angle: Math.atan2(matrix.b, matrix.a),
            opacity: Number(style.opacity),
            padding: parseFloat(style.paddingTop),
          }
        }

        return {
          start: timing.delay ?? 0,
          duration: Number(timing.duration),
          poseAt,
        }
      },
    )

    const starts = tracks.map((track) => track.start)
    const first = Math.min(...starts)

    if (new Set(tracks.map((track) => track.duration)).size !== 1)
      throw new Error('每颗键帽应采用同样的下落时长')
    if (
      new Set(starts).size !== tracks.length ||
      Math.abs(Math.max(...starts) - first - 300) > 0.1
    )
      throw new Error('起落时刻应各不相同，首尾相隔 300 毫秒')

    const high = tracks.map((track) => track.poseAt(first - 1))
    const angles = high.map((pose) => pose.angle)
    const offsets = high.map((pose) => pose.x)

    if (!high.every((pose) => pose.opacity > 0.99 && pose.lift >= 80))
      throw new Error('第一颗开始下落前，应能同时看到全部键帽悬在高处')
    if (
      Math.min(...angles) >= 0 ||
      Math.max(...angles) <= 0 ||
      Math.max(...offsets) - Math.min(...offsets) < 24
    )
      throw new Error('悬空的键帽应向两侧散开，并有不同的倾角')

    const midway = tracks.map(({ start, duration, poseAt }, i) => {
      const waiting = poseAt(start)
      const middle = poseAt(start + duration / 2)
      const seated = poseAt(start + duration)
      const pressed = poseAt(start + duration + 65)

      if (Math.abs(waiting.lift - high[i].lift) > 0.1)
        throw new Error('等待延迟期间键帽应停在原处')
      if (middle.lift <= waiting.lift / 2 || middle.lift >= waiting.lift)
        throw new Error('下落后半程应加速吸入键槽')
      if (
        Math.abs(seated.lift) > 0.1 ||
        Math.abs(seated.angle) > 0.01 ||
        pressed.padding <= 2
      )
        throw new Error('键帽应在贴合轴座时转正并按实')

      return middle.lift
    })

    if (Math.max(...midway) - Math.min(...midway) > 0.2)
      throw new Error('各键帽下落相同时间后应走过相同的高度')
  } finally {
    sample.remove()
  }
}
