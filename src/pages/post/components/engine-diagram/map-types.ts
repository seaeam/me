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
  label?: LocalizedText
}

export interface ArchitectureMap {
  title: LocalizedText
  overview: LocalizedText
  rows: { nodes: MapNode[]; links?: MapLink[] }[]
}
