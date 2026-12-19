import type { Object3D } from 'three'
import { diningImplement } from '../world/interiors/dining-tools'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'

let pen: Object3D | undefined,
  spoon: Object3D | undefined,
  sticks: Object3D | undefined,
  ladle: Object3D | undefined,
  cloth: Object3D | undefined,
  wrapper: Object3D | undefined,
  phone: Object3D | undefined

let bottle: Object3D | undefined,
  eraser: Object3D | undefined,
  chalk: Object3D | undefined,
  notes: Object3D | undefined

export function implementFor(task: string): Object3D | undefined {
  const utensil = diningImplement(task)

  if (utensil) return utensil

  if (task === 'drinkingWater' || task === 'sippingWater') {
    bottle ??= new Part()
      .cylZ(0, 0, -0.09, 0.035, 0.15, 10, 'g')
      .cylZ(0, 0, 0.06, 0.022, 0.045, 10)
      .build('water-bottle')

    return bottle
  }
  if (task === 'erasingBoard') {
    eraser ??= new Part()
      .box(0, -0.07, -0.03, 0.044, 0.14, 0.055, 'k')
      .build('board-eraser')

    return eraser
  }
  if (task === 'writingBoard') {
    chalk ??= new Part().box(0, -0.007, 0, 0.052, 0.014, 0.013).build('chalk')

    return chalk
  }
  if (
    ['packingNotebook', 'reviewingOutline', 'checkingTimetable'].includes(task)
  ) {
    notes ??= new Part()
      .box(-0.08, -0.145, -0.014, 0.16, 0.2, 0.018)
      .build('lesson-notes')

    return notes
  }
  if (['checkingShuttle', 'readingMessages', 'bedPhone'].includes(task)) {
    phone ??= new Part()
      .box(0, -0.037, -0.015, 0.012, 0.074, 0.147, 'k')
      .box(-0.002, -0.031, -0.008, 0.002, 0.062, 0.13, 'g')
      .build('phone')

    return phone
  }
  if (task === 'portioningFood' || task === 'stirringFood') {
    ladle ??= new Part()
      .box(-0.035, -0.012, 0, 0.31, 0.024, 0.018, 'k')
      .cylZ(0.27, 0, -0.03, 0.058, 0.04, 10)
      .build('serving-ladle')

    return ladle
  }
  if (task === 'wipingCounter') {
    cloth ??= new Part()
      .box(-0.07, -0.07, -0.03, 0.17, 0.14, 0.025)
      .build('counter-cloth')

    return cloth
  }
  if (task === 'packingMeal') {
    wrapper ??= new Part()
      .box(-0.02, -0.12, -0.04, 0.16, 0.16, 0.08)
      .build('wrapped-meal')

    return wrapper
  }
  if (task === 'usingSpoon' || task === 'restingSpoon') {
    spoon ??= new Part()
      .box(-0.035, -0.009, -0.006, 0.17, 0.018, 0.012, 'k')
      .cylZ(0.14, 0, -0.01, 0.032, 0.014, 10, 'g')
      .build('soup-spoon')

    return spoon
  }
  if (task === 'eatingMeal' || task === 'restingChopsticks') {
    if (!sticks) {
      const p = new Part()

      for (const offset of [-0.014, 0.014])
        p.box(-0.055, offset, -0.008, 0.215, 0.008, 0.008, 'k')

      sticks = p.build('chopsticks')
    }

    return sticks
  }
  if (
    ['takingNotes', 'charting', 'sketching', 'studyingStillLife'].includes(task)
  ) {
    pen ??= new Part().box(-0.04, 0, 0, 0.15, 0.015, 0.015, 'k').build('pen')

    return pen
  }
}
