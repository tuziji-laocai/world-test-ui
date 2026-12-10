import raw from '../../data/plate-content.json'

export interface PlateSource {
  label: string
  url: string
}

export interface PlateContent {
  lithosphere: string
  crust: string
  overview: string[]
  features: string[]
  boundaries: string[]
  motion: string
  sources: PlateSource[]
}

interface PlateContentFile {
  version: number
  plates: Record<string, PlateContent>
}

export const plateContent = (raw as unknown as PlateContentFile).plates

export function contentFor(id: string): PlateContent | undefined {
  return plateContent[id]
}
