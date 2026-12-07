import { expect, it, vi } from 'vitest'
import { admits } from '@/components/cqupt-campus/sim/attendance'
import * as teachingDay from '@/components/cqupt-campus/sim/teaching-day'

it('同一时刻的学生共用一份课表需求，倒拨至另一节课后再按个人分数放行', () => {
  const ranks = [0.01, 0.4, 0.995]

  const attend = (civil: number) =>
    ranks.map((rank) => admits({ kind: 'student', service: { rank } }, civil))

  const bell = vi.spyOn(teachingDay, 'bellAt')

  try {
    expect(attend(10.51)).toEqual([true, false, false])
    expect(bell).toHaveBeenCalledTimes(1)
    expect(attend(10.1)).toEqual([true, true, false])
    expect(bell).toHaveBeenCalledTimes(2)
  } finally {
    bell.mockRestore()
  }
})
