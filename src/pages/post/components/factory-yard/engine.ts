// Vite bundles the upstream engine as a lazy, side-effect-only entry. Its
// modules read the host bindings when they first run, after configure().
const entries = import.meta.glob('./vendor/yard/index.ts')

export const startEngine = entries['./vendor/yard/index.ts']
