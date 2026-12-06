interface VisibleModel {
  visible: boolean
}

export function actorDetail<Model extends VisibleModel, Pose>(
  clone: () => Model,
  attach: (model: Model) => void,
  joints: (model: Model) => Pose,
) {
  let instance: { model: Model; pose: Pose } | undefined
  let visible = true

  function load() {
    if (!instance) {
      const model = clone()

      model.visible = visible
      attach(model)
      instance = { model, pose: joints(model) }
    }

    return instance
  }

  function show(active: boolean) {
    visible = active
    if (active) load()
    if (instance) instance.model.visible = active
  }

  return { load, show }
}
