import { lookOf } from '@/pages/post/components/factory-yard/vendor/yard/models/people'
import {
  Box3,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Mesh,
  Scene,
  Sphere,
} from 'three'
import { buildCampusActor, limbPose } from '../models/actor-model'
import { vehicleLights } from '../models/vehicle-lights'
import type { CampusActor } from '../sim/traffic/actor-types'
import { tennisTrail } from '../world/sports/field-equipment'
import { actorDetail } from './actor-detail'
import { crowdFills } from './crowd-fills'
import { axleReach, bumperReach, clipSceneMaterial } from './scene-materials'
import type {
  Boundary,
  BuildingItem,
  MobileItem,
  PickingOwners,
} from './scene-types'

export function sceneMobiles(
  scene: Scene,
  actors: CampusActor[],
  boundary: Boundary,
  roadLights: ReturnType<typeof vehicleLights>,
  destinations: Map<string, BuildingItem>,
  pickables: PickingOwners,
) {
  const prototypes = new Map<string, Group>()

  function prototype(kind: string, variant: number, lite: boolean) {
    const key = [kind, variant, lite].join(':')

    const cached = prototypes.get(key)

    if (cached) return cached

    const group = buildCampusActor(kind, variant, lite)

    group.traverse((node) => clipSceneMaterial(node, boundary))

    // Bound the full model about its pivot so pitch, heading and scale
    // cannot cull a visible nose, wheel or head at the viewport edge.
    const sphere = new Box3()
      .setFromObject(group)
      .getBoundingSphere(new Sphere())

    group.userData.viewRadius = sphere.radius + sphere.center.length()
    prototypes.set(key, group)

    return group
  }

  const items = actors.map<MobileItem>((place) => {
    const { kind, id } = place

    const look = ['runner', 'player', 'footballer', 'tennisPlayer'].includes(
      kind,
    )
      ? 'racer'
      : 'walker'

    const { variant, scale } = lookOf(look, id)
    const vehicle = ['shuttle', 'van', 'car'].includes(kind)
    const person = !vehicle && kind !== 'ball'

    const outfit = person
      ? (place.matchSide ?? variant)
      : kind === 'car'
        ? variant % 2
        : (place.lineNumber ?? 0)

    const group = new Group()

    const modelKind =
      kind === 'ball' && place.discipline
        ? place.discipline === 'tennis'
          ? 'tennisBall'
          : 'football'
        : kind

    const detailed = prototype(modelKind, outfit, false)

    const detail = actorDetail(
      () => {
        const model = detailed.clone()

        if (modelKind === 'tennisBall') model.add(tennisTrail())

        return model
      },
      (model) => group.add(model),
      limbPose,
    )

    const lite =
      person || kind === 'van' || kind === 'car'
        ? prototype(kind, outfit, true).clone()
        : null

    if (kind !== 'student' && kind !== 'rider') detail.load()
    if (lite) group.add(lite)
    if (person) group.scale.setScalar(scale)

    scene.add(group)

    const o: MobileItem = {
      place,
      group,
      person,
      clipMaterial: boundary.material,
      halfLength: (bumperReach(kind) ?? 0.5) * group.scale.x,
      viewRadius: detailed.userData.viewRadius * group.scale.x,
      halfWidth:
        (kind === 'shuttle' ? 1.35 : vehicle ? 1.05 : 0.48) * group.scale.x,
      halfAxle: (axleReach(kind) ?? 0) * group.scale.x,
      halfTrack: kind === 'cycle' ? 0 : kind === 'shuttle' ? 1.2 : 0.9,
      bodyDetail: detail,
      get full() {
        return detail.load().model
      },
      lite,
      signal:
        kind === 'van' || kind === 'car' || kind === 'shuttle'
          ? roadLights.attach(group, kind)
          : null,
      destination: place.visit ? destinations.get(place.visit.place.id) : null,
      pose: null,
      anchor: [0, 0],
      get limbs() {
        return detail.load().pose
      },
      pedalLite: kind === 'cycle' && lite ? limbPose(lite) : null,
      swimLite: kind === 'swimmer' && lite ? limbPose(lite) : null,
      phase: 0,
    }

    pickables.set(group, o)

    return o
  })

  const crowd = crowdFills(
    items.flatMap((item) => {
      const { lite } = item

      if (!lite || !['student', 'rider'].includes(item.place.kind)) return []

      return [
        {
          group: item.group,
          lite: {
            get visible() {
              return lite.visible
            },
            children: lite.children.filter(
              (node): node is Mesh => node instanceof Mesh,
            ),
          },
          get pose() {
            return item.pose
          },
        },
      ]
    }),
    (face, capacity) => {
      const batch = new InstancedMesh(face.geometry, face.material, capacity)

      batch.count = 0
      batch.visible = false
      batch.frustumCulled = false
      batch.instanceMatrix.setUsage(DynamicDrawUsage)
      // The original body owns hits. This mesh submits the same visible faces.
      batch.raycast = () => {}
      scene.add(batch)

      return batch
    },
  )

  const shuttles = items.filter((o) => o.place.kind === 'shuttle')
  const byId = new Map(items.map((o) => [o.place.id, o]))

  return { items, crowd, shuttles, byId }
}
