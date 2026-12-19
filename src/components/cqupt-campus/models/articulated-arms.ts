import { benchReach } from './bench-press'
import { joint } from './actor-rig'
import type { Group, Object3D } from 'three'
import { implementFor } from './hand-props'
import { pageAngle } from './book'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'

const segment = 0.34
const sleeves = new Map<string, Group>()

// Joint positions are measured from the shoulder, in metres forward and down.
// A seated hand clears a 76 cm desk; the reach at a shelf stays at chest height.
function handTarget(
  task: string,
  time: number,
  right: boolean,
  handHeight: number,
) {
  const t = time * 1.7
  const wave = Math.sin(t)
  const reach = (1 - Math.cos(t)) / 2

  switch (task) {
    case 'relaxedStanding':
      return right ? [0.075 + 0.03 * wave, 0.62] : [0.045 - 0.03 * wave, 0.63]
    case 'shoulderBreak': {
      const u = Math.sin(Math.PI * Math.min(1, time / 3.6))

      return [
        0.08 + 0.28 * u,
        0.62 - 0.63 * u + (right ? -0.09 : 0.09) * wave * u,
      ]
    }
    case 'looseningShoulders':
      return [0.2 + 0.19 * reach, 0.32 - 0.72 * reach]
    case 'stretchingBySeat':
      return [0.12 + 0.15 * reach, 0.58 - 0.98 * reach]
    case 'checkingNotes':
      return right ? [0.46 + 0.04 * wave, 0.26] : [0.39, 0.28]
    case 'restingEyes':
      return right ? [0.32 - 0.13 * reach, 0.33 - 0.54 * reach] : [0.35, 0.34]
    case 'restingHands':
    case 'lookingAroundSeat':
    case 'watchingVideo':
      return [right ? 0.27 + 0.03 * wave : 0.31, 0.37 + 0.015 * reach]
    case 'laptopGame':
      return right
        ? [0.5 + 0.065 * wave, 0.25]
        : [0.54, 0.26 + 0.025 * Math.sin(t * 5)]
    case 'bedPhone':
    case 'readingMessages': {
      const up = Math.max(0, Math.min(1, time / 0.65, (4 - time) / 0.65))
      const bed = task === 'bedPhone'

      return right
        ? [0.24 + 0.12 * up, 0.36 - (bed ? 0.51 : 0.39) * up + 0.018 * wave]
        : [0.27 + 0.05 * up, 0.36 - 0.26 * up]
    }
    case 'readingPassage':
    case 'readingNotes':
      return [right ? 0.52 : 0.48, 0.28]
    case 'reviewingScreen':
    case 'readingResults':
      return [0.39, 0.28]
    case 'checkingConnections':
      return right ? [0.53, 0.26] : [0.46, 0.3]
    case 'restingSpoon':
    case 'restingChopsticks':
      return right ? [0.52, 0.27] : [0.5, 0.29]
    case 'studyingStillLife':
      return right ? [0.29, 0.2] : [0.39, 0.33]
    case 'sippingWater':
    case 'drinkingWater': {
      const lift = Math.max(0, Math.min(1, time / 0.65, (2.5 - time) / 0.65))

      return right ? [0.37 - 0.17 * lift, 0.27 - 0.41 * lift] : [0.32, 0.37]
    }
    case 'packingNotebook':
      return [0.28 + 0.19 * reach, 0.29 + 0.035 * wave]
    case 'stretchingAtDesk':
      return [0.19 + 0.27 * reach, 0.15 - 0.64 * reach]
    case 'checkingTimetable':
    case 'reviewingOutline':
      return right ? [0.38, 0.17 + wave * 0.04] : [0.29, 0.25]
    case 'turningAtBoard':
      return [0.13, 0.46]
    case 'writingBoard':
    case 'erasingBoard':
      return right ? [0.365, -0.06 + 0.065 * Math.sin(7 * time)] : [0.13, 0.5]
    case 'controllingDribble':
    case 'gatheringShot':
      return right ? [0.32, 1.37 - handHeight] : [0.2, 0.31]
    case 'shotFollowThrough':
      return right ? [0.32 + 0.14 * time, -0.28 - 0.22 * time] : [0.27, -0.04]
    case 'passingToTeammate':
    case 'readyToCatch':
      return [0.32 + 0.24 * Math.sin((Math.PI * time) / 0.6), 0.19]
    case 'running': {
      const pump = (right ? 1 : -1) * Math.cos(time)

      return [0.17 + 0.29 * pump, 0.3 - 0.13 * pump]
    }
    case 'markingOpponent':
      return [right ? 0.42 : 0.36, 0.18 + 0.06 * wave]
    case 'contestingShot':
      return [0.28, -0.57 * Math.sin(Math.PI * Math.min(1, time / 1.15))]
    case 'checkingShuttle': {
      const lift = Math.max(0, Math.min(1, time / 0.7, (4 - time) / 0.7))

      return right ? [0.1 + 0.24 * lift, 0.55 - 0.59 * lift] : [0.08, 0.6]
    }
    case 'pouringDrink':
      return right ? [0.43 + 0.035 * wave, 0.25 - 0.12 * reach] : [0.49, 0.36]
    case 'boxingColdDish':
    case 'preparingColdBoxes':
    case 'restockingCups':
      return [0.46 + 0.05 * Math.sin(t + Number(right)), 0.36 - 0.08 * reach]
    case 'checkingStock':
      return right ? [0.31, 0.23] : [0.37 + 0.02 * wave, 0.2]
    case 'portioningFood':
      return right ? [0.49 - 0.13 * reach, 0.28 - 0.2 * reach] : [0.37, 0.31]
    case 'stirringFood':
      return right ? [0.46 + 0.05 * wave, 0.25 + 0.025 * reach] : [0.28, 0.4]
    case 'packingMeal':
      return [0.49 + 0.05 * Math.sin(t + Number(right)), 0.35 + 0.04 * reach]
    case 'wipingCounter':
      return right ? [0.535, 0.4] : [0.18, 0.49]
    case 'raisingHand': {
      const up = Math.max(0, Math.min(1, time / 0.45, (2 - time) / 0.4))

      return right ? [0.28 - 0.13 * up, 0.28 - 0.88 * up] : [0.35, 0.31]
    }
    case 'answeringQuestion':
      return right ? [0.32 + 0.09 * wave, 0.12 + 0.08 * reach] : [0.35, 0.31]
    case 'listeningInClass':
      return [right ? 0.39 : 0.34, 0.32]
    case 'askingQuestion':
      return right ? [0.55 + 0.06 * reach, -0.08] : [0.18, 0.45]
    case 'hearingAnswer':
      return [right ? 0.24 : 0.1, right ? 0.33 : 0.54]
    case 'explainingLesson':
      return right ? [0.42 + 0.14 * reach, 0.17 - 0.3 * reach] : [0.28, 0.38]
    case 'turningPages':
      return right
        ? [0.55 + 0.045 * wave, 0.29 - 0.15 * Math.sin(pageAngle(time))]
        : [0.53, 0.29]
    case 'sketching':
      return right ? [0.51 + 0.045 * wave, 0.04 + 0.12 * reach] : [0.32, 0.31]
    case 'takingNotes':
    case 'charting':
      return right ? [0.56 + 0.035 * Math.sin(t * 3), 0.27] : [0.5, 0.3]
    case 'catalogueSearch':
    case 'typingNotes':
      return [
        0.54 + 0.025 * wave,
        0.29 + 0.025 * Math.sin(3 * t + (right ? 0 : 2)),
      ]
    case 'usingSpoon':
    case 'eatingMeal':
      return right ? [0.52 - 0.33 * reach, 0.27 - 0.48 * reach] : [0.5, 0.29]
    case 'choosingGroceries':
    case 'browsingShelves':
    case 'choosingJournal':
      return right ? [0.42 + 0.16 * reach, 0.18 - 0.36 * reach] : [0.21, 0.38]
    case 'testingBoard':
      return right ? [0.54 + 0.04 * wave, 0.29] : [0.51, 0.29]
    case 'restingBetweenSets': {
      const u = Math.sin(time) ** 2

      return [0.48 - 0.28 * u, 0.29 * u]
    }
    case 'recoveringStretch': {
      const u = Math.sin(time) ** 2

      return [0.26 - 0.17 * u, 0.34 + 0.28 * u]
    }
    case 'benchPress':
      return [handHeight, benchReach(handHeight)]
    case 'matStretch':
      return [0.26 + 0.12 * wave, 0.34 - 0.88 * reach]
    case 'stretching':
      return [0.18 + 0.29 * reach, 0.35 - 0.92 * reach]
    case 'carryingTray':
      return [0.4, 0.41]
    case 'readingNotices':
      return right ? [0.36 + 0.14 * reach, -0.03] : [0.1, 0.54]
    case 'adjustingScope':
    case 'consultingAtlas':
    case 'checkingOut':
    case 'sortingFiles':
    case 'checkingSupplies':
    case 'returningTray':
    case 'scanningBook':
      return [0.45 + 0.08 * Math.sin(t + (right ? 0 : 1)), 0.39 - 0.09 * reach]
    default:
      return [0.37, 0.33]
  }
}

function armParts(tone: string) {
  const existing = sleeves.get(tone)

  if (existing) return existing

  const upper = new Part().box(-0.05, -0.05, -segment, 0.1, 0.1, segment, tone)

  const lower = new Part().box(-0.045, -0.045, -0.27, 0.09, 0.09, 0.27, tone)

  lower.box(-0.041, -0.04, -segment, 0.082, 0.08, 0.07)

  const forearm = lower.build('forearm')

  forearm.position.y = -segment

  const arm = upper.build('working-arm')

  arm.add(forearm)
  sleeves.set(tone, arm)

  return arm
}

export function articulatedArms(
  group: Object3D,
  left: Object3D,
  right: Object3D,
) {
  const arms = [left, right].map((straight) => {
    const arm = armParts(group.userData.sleeveTone).clone()

    arm.position.copy(straight.position)
    group.add(arm)

    return { straight, arm, elbow: joint(arm, 'forearm') }
  })

  let tool: Object3D | undefined, lastTask: string | undefined

  return (task: string | null | undefined, time: number, handHeight = 1) => {
    for (const [i, { arm, elbow, straight }] of arms.entries()) {
      arm.visible = Boolean(task)
      if (!task) continue

      straight.visible = false

      const [forward, down] = handTarget(task, time, i === 1, handHeight)

      const half = Math.acos(
        Math.min(1, Math.hypot(forward, down) / (2 * segment)),
      )

      arm.rotation.y =
        ['writingBoard', 'erasingBoard'].includes(task) && i === 1
          ? 0.26 * Math.sin(4 * time)
          : task === 'turningPages' && i === 1
            ? -0.45 * Math.sin(pageAngle(time))
            : i === 1 &&
                ['wipingCounter', 'stirringFood', 'portioningFood'].includes(
                  task,
                )
              ? 0.24 * Math.sin(time * 1.7)
              : 0
      arm.rotation.z = Math.atan2(forward, down) - half
      elbow.rotation.z = 2 * half
      if (i === 1) {
        if (task !== lastTask) {
          if (tool) elbow.remove(tool)

          tool = implementFor(task)?.clone()
          if (tool) {
            tool.position.y = -segment
            elbow.add(tool)
          }

          lastTask = task
        }
        if (tool) {
          const tilt =
            tool.name === 'drink-pitcher'
              ? -0.78 * ((1 - Math.cos(time * 1.7)) / 2)
              : tool.name === 'serving-ladle'
                ? -0.15
                : ['counter-cloth', 'wrapped-meal'].includes(tool.name)
                  ? 0
                  : -0.48

          tool.rotation.z = tilt - arm.rotation.z - elbow.rotation.z
        }
      }
    }

    if (!task) left.visible = true
  }
}
