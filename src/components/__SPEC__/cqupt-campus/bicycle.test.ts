// @vitest-environment jsdom
import { Box3, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

it('曲柄转一周，双脚始终踏在两侧相对的踏板上，膝盖朝前弯曲', async () => {
  const { buildCampusActor, limbPose } =
    await import('@/components/cqupt-campus/models/actor-model')

  const bike = buildCampusActor('cycle').clone()
  const animate = limbPose(bike)

  function part(name: string) {
    const object = bike.getObjectByName(name)

    expect(object, name).toBeDefined()

    return object
  }

  const joint = (name: string) => part(name)!.getWorldPosition(new Vector3())
  const axis = joint('crank')
  const jointLengths = []
  const samples = []

  for (let step = 0; step <= 32; step++) {
    animate((step * 2 * Math.PI) / 32, true, true)
    bike.updateMatrixWorld(true)

    const pedals = []

    for (const side of ['L', 'R']) {
      const platform = part('pedal' + side)!.children.find(
        (o) => o.userData.fill,
      )!

      const pedal = new Box3().setFromObject(platform)
      const shoe = new Box3().setFromObject(part('shoe' + side)!)
      const contact = pedal.getCenter(new Vector3())

      expect(shoe.min.y).toBeCloseTo(pedal.max.y, 5)
      expect(contact.x).toBeGreaterThan(shoe.min.x)
      expect(contact.x).toBeLessThan(shoe.max.x)
      expect(contact.z).toBeCloseTo(shoe.getCenter(new Vector3()).z, 5)
      pedals.push(contact)

      const hip = joint('thigh' + side)
      const knee = joint('shin' + side)
      const ankle = joint('shoe' + side)
      const lengths = [hip.distanceTo(knee), knee.distanceTo(ankle)]

      if (!jointLengths.length) jointLengths.push(...lengths)

      expect(lengths[0]).toBeCloseTo(jointLengths[0], 5)
      expect(lengths[1]).toBeCloseTo(jointLengths[1], 5)
      expect(knee.x).toBeGreaterThan((hip.x + ankle.x) / 2)

      const thighEnd = part('thigh' + side)!.localToWorld(
        new Vector3(0, -lengths[0], 0),
      )

      const shinEnd = part('shin' + side)!.localToWorld(
        new Vector3(0, -lengths[1], 0),
      )

      expect(thighEnd.distanceTo(knee)).toBeLessThan(1e-5)
      expect(shinEnd.distanceTo(ankle)).toBeLessThan(1e-5)
    }

    const middle = pedals[0].clone().lerp(pedals[1], 0.5)

    expect(middle.x).toBeCloseTo(axis.x, 5)
    expect(middle.y).toBeCloseTo(axis.y, 5)
    samples.push(pedals[0])
  }

  expect(samples[0].distanceTo(samples[16])).toBeGreaterThan(0.25)
  expect(samples[0].distanceTo(samples[32])).toBeLessThan(1e-5)
})
