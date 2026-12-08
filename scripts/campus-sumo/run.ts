import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import { createServer } from 'vite'
import type { CampusFeatureCollection } from '../../src/components/cqupt-campus/kernel/geo-types'

const [output, ...seeds] = process.argv.slice(2)

if (!output)
  throw new Error('Usage: node scripts/campus-sumo/run.ts OUTPUT [SEED ...]')

const root = fileURLToPath(new URL('../../', import.meta.url))

const server = await createServer({
  root,
  configFile: false,
  resolve: { alias: { '@': resolve(root, 'src') } },
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
  logLevel: 'error',
})

try {
  const { makeCampus } = (await server.ssrLoadModule(
    '/src/components/cqupt-campus/kernel/model.ts',
  )) as typeof import('../../src/components/cqupt-campus/kernel/model')

  const { makeTraffic } = (await server.ssrLoadModule(
    '/src/components/cqupt-campus/sim/simulation.ts',
  )) as typeof import('../../src/components/cqupt-campus/sim/simulation')

  const { exportCorridor } = (await server.ssrLoadModule(
    '/scripts/campus-sumo/corridor.ts',
  )) as typeof import('./corridor')

  const { observeNative } = (await server.ssrLoadModule(
    '/scripts/campus-sumo/native.ts',
  )) as typeof import('./native')

  const { collectDemand } = (await server.ssrLoadModule(
    '/scripts/campus-sumo/demand.ts',
  )) as typeof import('./demand')

  const geo = (name: string): CampusFeatureCollection =>
    JSON.parse(
      readFileSync(
        resolve(root, 'public/media/cqupt-campus', name + '.geojson'),
        'utf8',
      ),
    )

  const terrain = readFileSync(
    resolve(root, 'src/components/cqupt-campus/data/terrain.csv'),
    'utf8',
  )

  const campus = geo('campus'),
    atlas = geo('atlas')

  const failed = []
  let busYielded = false

  for (const seed of seeds.length ? seeds : ['1', '2', '3', '4', '5']) {
    if (!/^\d+$/.test(seed)) throw new Error('Expected an integer seed')

    const model = makeCampus(campus, terrain, atlas, 'sumo-' + seed)
    const actors = makeTraffic(model)
    const site = exportCorridor(model, actors)
    const dir = resolve(output, seed)

    mkdirSync(dir, { recursive: true })

    const demand = collectDemand(site, actors)

    writeFileSync(
      resolve(dir, 'campus.json'),
      JSON.stringify({ seed: Number(seed), site, demand }, null, 2),
    )

    const native = observeNative(actors, site, demand.start, demand.duration)

    writeFileSync(resolve(dir, 'native.json'), JSON.stringify(native, null, 2))

    const result = spawnSync(
      'python3',
      ['-B', resolve(root, 'scripts/campus-sumo/verify.py'), dir],
      { stdio: 'inherit' },
    )

    if (result.error) throw result.error
    if (result.status !== 0 || native.contacts.length) failed.push(seed)
    if (result.status !== 0) continue

    const report: Record<string, { pedestrianYields: { vehicle: string }[] }> =
      JSON.parse(readFileSync(resolve(dir, 'report.json'), 'utf8'))

    busYielded ||= report['reserved.measured.people'].pedestrianYields.some(
      (y) => y.vehicle.startsWith('shuttle-'),
    )
  }

  if (!busYielded) failed.push('no observed shuttle yielding to a pedestrian')
  if (failed.length)
    throw new Error(
      'Traffic verification failed for seeds ' + failed.join(', '),
    )
} finally {
  await server.close()
}
