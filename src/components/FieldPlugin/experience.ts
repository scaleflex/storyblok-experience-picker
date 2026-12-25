export const SPOTLIGHT_URL = 'https://spotlight.scaleflex.com'

export const TYPE_LABELS: Record<string, string> = {
  HOTSPOT: 'Hotspot',
  SPIN_360: '360° spin',
  BEFORE_AFTER: 'Before / After',
  TOUR: 'Tour',
  THREE_D_VIEW: '3D View',
  VIDEO_HOTSPOT: 'Video hotspot',
  SPOTLIGHT: 'Spotlight',
}

export interface EmbedCode {
  js: string
  iframe: string
  react: string
  link: string
}

/** What Spotlight knows about an experience besides its id and embed code. */
export interface ExperienceMetadata {
  type: string
  name: string
  description: string | null
  thumbnail: string | null
  /** e.g. "16:9", "auto", "custom" */
  aspectRatio: string | null
  tags: string[]
  updatedAt: string
}

/** One item of the stored field value. */
export interface Experience extends ExperienceMetadata {
  id: string
  source: 'spotlight'
  embedCode: EmbedCode
}

/** An experience as Spotlight sends it; only id, type and name are relied upon. */
export type SpotlightExperience = Pick<Experience, 'id' | 'type' | 'name'> &
  Partial<ExperienceMetadata>

export interface PickerResult {
  experience: SpotlightExperience
  embedCode: EmbedCode
}

export const toExperience = ({
  experience,
  embedCode,
}: PickerResult): Experience => ({
  id: experience.id,
  type: experience.type,
  name: experience.name,
  description: experience.description ?? null,
  thumbnail: experience.thumbnail ?? null,
  aspectRatio: experience.aspectRatio ?? null,
  tags: experience.tags ?? [],
  updatedAt: experience.updatedAt ?? '',
  source: 'spotlight',
  embedCode: {
    js: embedCode.js,
    iframe: embedCode.iframe,
    react: embedCode.react,
    link: embedCode.link,
  },
})

/** Width divided by height. Like Spotlight's own embed code, "auto" and "custom" fall back to 16:9. */
export const aspectRatioOf = (value: string | null): number => {
  const [width, height] = (value ?? '').split(/[:/]/).map(Number)
  return width > 0 && height > 0 ? width / height : 16 / 9
}
