import { globSync } from 'node:fs'
import { expect, it } from 'vitest'

it('项目维护的模块和脚本都使用 TypeScript', () => {
  const paths = globSync([
    '*.{js,jsx,mjs,cjs}',
    '{src,build,api,server,scripts,public}/**/*.{js,jsx,mjs,cjs}',
  ])

  expect(paths.sort()).toEqual([])
})
