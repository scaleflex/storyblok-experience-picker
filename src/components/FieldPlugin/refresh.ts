import { SPOTLIGHT_URL } from './experience'
import type {
  Experience,
  ExperienceMetadata,
  SpotlightExperience,
} from './experience'

const PAGE_SIZE = 100

export class SpotlightApiError extends Error {
  constructor(public status: number) {
    super(`Spotlight API responded with ${status}`)
  }
}

/**
 * Looks the given ids up in the workspace's published experiences. The API cannot fetch by id, so this
 * walks the list until every id is found or the list ends. Throws if any page fails: with a page missing,
 * an experience that still exists would be reported as gone.
 */
export const fetchPublished = async (
  apiKey: string,
  ids: string[],
): Promise<Map<string, SpotlightExperience>> => {
  const wanted = new Set(ids)
  const found = new Map<string, SpotlightExperience>()
  let skip = 0

  while (found.size < wanted.size) {
    const response = await fetch(
      `${SPOTLIGHT_URL}/api/v1/picker/${encodeURIComponent(apiKey)}/experiences?take=${PAGE_SIZE}&skip=${skip}`,
      { cache: 'no-store' },
    )
    if (!response.ok) throw new SpotlightApiError(response.status)

    const page: { data: SpotlightExperience[]; total: number } =
      await response.json()
    for (const experience of page.data) {
      if (wanted.has(experience.id)) found.set(experience.id, experience)
    }

    skip += page.data.length
    if (page.data.length === 0 || skip >= page.total) break
  }
  return found
}

const METADATA_KEYS: (keyof ExperienceMetadata)[] = [
  'type',
  'name',
  'description',
  'thumbnail',
  'aspectRatio',
  'tags',
  'updatedAt',
]

/** Experiences missing from `published`, and fields the API leaves out, are kept as they are. */
export const applyMetadata = (
  experiences: Experience[],
  published: Map<string, SpotlightExperience>,
): Experience[] =>
  experiences.map((experience) => {
    const latest = published.get(experience.id)
    if (!latest) return experience
    const changes = METADATA_KEYS.filter((key) => latest[key] !== undefined).map(
      (key) => [key, latest[key]],
    )
    return { ...experience, ...Object.fromEntries(changes) }
  })
