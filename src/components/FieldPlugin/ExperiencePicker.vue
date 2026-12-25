<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { SPOTLIGHT_URL, toExperience } from './experience'
import type { Experience, PickerResult } from './experience'

// The CDN has no `latest` alias, so the version is pinned.
const PICKER_JS =
  'https://cdn.scaleflex.com/experiences-picker/1.0.8/experiences-picker.min.js'
const KEY_ERROR_CODES = ['INVALID_API_KEY', 'MISSING_KEY']

const props = defineProps<{
  apiKey: string
  // theme: 'light' | 'dark' // `theme` option disabled for now, see index.vue
  selectedIds: string[]
}>()

const emit = defineEmits<{
  select: [experience: Experience]
  close: []
}>()

const containerEl = ref<HTMLElement | null>(null)
const message = ref('')
const canRetry = ref(false)
let picker: { destroy: () => void } | null = null
let unmounted = false

const loadScript = (src: string): Promise<void> =>
  new Promise((resolve, reject) => {
    if (window.SpotlightPicker) {
      resolve()
      return
    }
    const script = document.createElement('script')
    script.src = src
    script.onload = () => resolve()
    script.onerror = () => {
      script.remove()
      reject(new Error(`Failed to load: ${src}`))
    }
    document.head.appendChild(script)
  })

const showMessage = (text: string, retry: boolean) => {
  message.value = text
  canRetry.value = retry
}

const onSelect = (result: PickerResult) => {
  if (!result?.experience?.id || !result.embedCode?.link) {
    console.error('Experience Picker: unexpected selection', result)
    showMessage('This experience could not be read. Please try another one.', true)
    return
  }
  if (props.selectedIds.includes(result.experience.id)) {
    showMessage(`"${result.experience.name}" is already in this field.`, true)
    return
  }
  emit('select', toExperience(result))
}

const openPicker = async () => {
  message.value = ''
  try {
    await loadScript(PICKER_JS)
  } catch (error) {
    console.error(error)
    showMessage(
      'The Spotlight picker could not be loaded. Check your connection and try again.',
      true,
    )
    return
  }
  // The modal may have been closed while the script was loading
  if (unmounted || !window.SpotlightPicker || !containerEl.value) return

  // The picker removes its own iframe before calling onSelect and onCancel, but not onError
  picker = window.SpotlightPicker.open({
    apiKey: props.apiKey,
    // Required: the library would otherwise derive the app URL from its own CDN address
    appUrl: SPOTLIGHT_URL,
    // theme: props.theme, // disabled for now: Spotlight's default (light) is used
    container: containerEl.value,
    onSelect,
    onCancel: () => emit('close'),
    onError: (error) => {
      console.warn('Experience Picker: Spotlight picker error', error)
      // For any other error the picker shows its own message and a "Try again" button
      if (!error?.code || !KEY_ERROR_CODES.includes(error.code)) return
      picker?.destroy()
      showMessage(
        'The Spotlight API key is invalid or has expired. Please update the apiKey option of this field.',
        false,
      )
    },
  })
}

onMounted(openPicker)
onBeforeUnmount(() => {
  unmounted = true
  picker?.destroy()
})
</script>

<template>
  <div class="xp-picker">
    <div
      v-show="!message"
      ref="containerEl"
      class="xp-picker-container"
    />
    <div
      v-if="message"
      class="xp-picker-message"
      role="alert"
    >
      <p>{{ message }}</p>
      <div class="xp-actions">
        <button
          v-if="canRetry"
          type="button"
          class="btn"
          @click="openPicker"
        >
          Back to the picker
        </button>
        <button
          type="button"
          class="btn bg-gray"
          @click="emit('close')"
        >
          Close
        </button>
      </div>
    </div>
  </div>
</template>
