import { execFileSync, execSync, spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { devNull, tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import process from 'node:process'
import { expect, it } from 'vitest'

it('安装依赖后，git commit 在检查失败时停止，三项通过后才创建提交', () => {
  const hooks = resolve(import.meta.dirname, '..')

  const { scripts } = JSON.parse(
    readFileSync(resolve(hooks, '../../package.json'), 'utf8'),
  )

  const cwd = mkdtempSync(join(tmpdir(), 'repo-check-'))

  const env = {
    ...Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')),
    ),
    GIT_CONFIG_GLOBAL: devNull,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.invalid',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.invalid',
  }

  const log = join(cwd, 'checks.log')

  try {
    execFileSync('git', ['init', '--quiet'], { cwd, env })
    cpSync(hooks, join(cwd, 'scripts/git-hooks'), {
      recursive: true,
      filter: (path) => basename(path) !== '__SPEC__',
    })
    writeFileSync(
      join(cwd, 'package.json'),
      JSON.stringify({
        private: true,
        scripts: {
          prepare: scripts.prepare,
          check: scripts.check,
          'format:check': 'node probe.mjs format',
          test: 'node probe.mjs test',
          build: 'node probe.mjs build',
        },
      }),
    )
    writeFileSync(
      join(cwd, 'probe.mjs'),
      [
        "import { appendFileSync } from 'node:fs'",
        "appendFileSync('checks.log', process.argv[2] + '\\n')",
        'if (process.argv[2] === process.env.FAIL_STAGE) process.exit(1)',
      ].join('\n'),
    )
    execSync('pnpm install --offline --no-frozen-lockfile', {
      cwd,
      env,
      stdio: 'pipe',
    })
    execFileSync('git', ['add', '.'], { cwd, env })

    const commit = ['commit', '--quiet', '-m', 'fixture']

    const rejected = spawnSync('git', commit, {
      cwd,
      env: { ...env, FAIL_STAGE: 'test' },
    })

    expect(rejected.status).toBe(1)
    expect(readFileSync(log, 'utf8')).toBe('format\ntest\n')
    expect(
      spawnSync('git', ['rev-parse', '--verify', 'HEAD'], { cwd, env }).status,
    ).not.toBe(0)

    writeFileSync(log, '')
    execFileSync('git', commit, { cwd, env, stdio: 'pipe' })
    expect(readFileSync(log, 'utf8')).toBe('format\ntest\nbuild\n')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 30_000)
