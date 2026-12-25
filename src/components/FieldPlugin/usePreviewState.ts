import { ref } from 'vue'

const STORAGE_KEY = 'sfx_xp_preview'
const INDEX_KEY = 'sfx_xp_preview_idx'

// Storyblok renders the portal modal in a new iframe, so localStorage carries the preview state over from
// the main one. Cleared right after reading: a full page reload always starts without a preview.
export const isPreviewMode = ref(localStorage.getItem(STORAGE_KEY) === '1')
export const previewIndex = ref(Number(localStorage.getItem(INDEX_KEY) ?? 0))

const clearStorage = () => {
  localStorage.removeItem(STORAGE_KEY)
  localStorage.removeItem(INDEX_KEY)
}
clearStorage()

export const startPreview = (index: number) => {
  isPreviewMode.value = true
  previewIndex.value = index
  localStorage.setItem(STORAGE_KEY, '1')
  localStorage.setItem(INDEX_KEY, String(index))
}

export const stopPreview = () => {
  isPreviewMode.value = false
  clearStorage()
}
