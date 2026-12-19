// The bar moves from the hooks towards the sternum before the descent.
export const benchReach = (height: number) =>
  Math.min(0.17, Math.sqrt(Math.max(0, 0.48 - height)) * 0.62)
