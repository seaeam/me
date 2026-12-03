export type LocalizedText = string | { zh: string; en: string }

export interface MapNode {
  title: LocalizedText
  icon: string
  tone: 'teal' | 'blue' | 'purple' | 'green' | 'red'
  fields: LocalizedText[]
  emphasis?: LocalizedText
  detail: LocalizedText
}

export interface MapLink {
  from: number
  to: number
  // A port is offset from its node's centre by this fraction of its column.
  outlet?: number
  inlet?: number
  delayMs?: number
  label?: LocalizedText
}

export interface AtlasNode extends MapNode {
  proof?:
    | 'catalog'
    | 'document'
    | 'schema'
    | 'projection'
    | 'renderer'
    | 'preview'
    | 'print'
    | 'snapshot'
  point?: [number, number]
  tag: LocalizedText
}

export interface ArchitectureMap<Node extends MapNode = MapNode> {
  title: LocalizedText
  overview: LocalizedText
  rows: { nodes: Node[]; links?: MapLink[] }[]
}

export interface RouteAtlas extends ArchitectureMap<AtlasNode> {
  plate: 'register' | 'duplex'
}
