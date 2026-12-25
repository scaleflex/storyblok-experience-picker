<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useFieldPlugin } from '@storyblok/field-plugin/vue3'
import { VueDraggableNext } from 'vue-draggable-next'
import './index.css'
import ExperiencePicker from './ExperiencePicker.vue'
import ModalToggle from './ModalToggle.vue'
import PreviewModal from './PreviewModal.vue'
import { TYPE_LABELS } from './experience'
import type { Experience } from './experience'
import { SpotlightApiError, applyMetadata, fetchPublished } from './refresh'
import {
  isPreviewMode,
  previewIndex,
  startPreview,
  stopPreview,
} from './usePreviewState'

const plugin = useFieldPlugin<Experience[]>({
  enablePortalModal: true,
  // A new field holds '' or nothing; read as empty without writing to the story
  validateContent: (content) => ({
    content: Array.isArray(content) ? content : [],
  }),
})

const apiKey = computed(() => String(plugin.data?.options.apiKey ?? '').trim())
// `theme` option disabled for now. To restore it, uncomment this, the `theme` prop and its use in
// ExperiencePicker.vue, pass `:theme="theme"` to <ExperiencePicker> below and uncomment its line in the config help.
// const theme = computed(() =>
//   plugin.data?.options.theme === 'dark' ? 'dark' : 'light',
// )
const limit = computed(() => Number(plugin.data?.options.limit) || 0)
const isModalOpen = computed(() => plugin.data?.isModalOpen ?? false)

// A local copy, updated at once by `save`: two quick edits would otherwise both start from the old content.
// filter(Boolean): the SDK shrinks arrays with `delete`, which leaves empty slots at the end.
const experiences = ref<Experience[]>([])
watch(
  () => plugin.data?.content,
  (content) => {
    experiences.value = (content ?? []).filter(Boolean)
  },
  { deep: true, immediate: true },
)

const save = (updated: Experience[]) => {
  experiences.value = updated
  plugin.actions?.setContent(updated)
}

const selectedIds = computed(() => experiences.value.map(({ id }) => id))
const isLimitReached = computed(
  () => limit.value > 0 && experiences.value.length >= limit.value,
)

const closeModal = () => plugin.actions?.setModalOpen(false)

// Also covers Storyblok's own close button and Escape
watch(isModalOpen, (isOpen) => {
  if (!isOpen) stopPreview()
})

const openPicker = () => {
  stopPreview()
  plugin.actions?.setModalOpen(true)
}

const addExperience = (experience: Experience) => {
  save([...experiences.value, experience])
  closeModal()
}

const removeExperience = (id: string) =>
  save(experiences.value.filter((experience) => experience.id !== id))

const openPreview = (index: number) => {
  startPreview(index)
  plugin.actions?.setModalOpen(true)
}

const isRefreshing = ref(false)
const refreshError = ref('')
const unavailableIds = ref<string[]>([])

const refresh = async () => {
  isRefreshing.value = true
  refreshError.value = ''
  const ids = selectedIds.value
  try {
    const published = await fetchPublished(apiKey.value, ids)
    unavailableIds.value = ids.filter((id) => !published.has(id))
    const updated = applyMetadata(experiences.value, published)
    if (JSON.stringify(updated) !== JSON.stringify(experiences.value)) {
      save(updated)
    }
  } catch (error) {
    console.error('Experience Picker: refresh failed', error)
    const isKeyError =
      error instanceof SpotlightApiError && [401, 403].includes(error.status)
    refreshError.value = isKeyError
      ? 'The Spotlight API key is invalid or has expired.'
      : 'Refresh failed. Please try again later.'
  } finally {
    isRefreshing.value = false
  }
}
</script>

<template>
  <template v-if="plugin.type === 'loaded'">
    <PreviewModal
      v-if="isModalOpen && isPreviewMode && experiences[previewIndex]"
      :experiences="experiences"
      :index="previewIndex"
      @navigate="previewIndex = $event"
    />
    <ExperiencePicker
      v-else-if="isModalOpen && apiKey"
      :api-key="apiKey"
      :selected-ids="selectedIds"
      @select="addExperience"
      @close="closeModal"
    />

    <div v-else>
      <div
        v-if="!apiKey"
        class="xp-config"
      >
        <p>
          Please add the required option <strong>apiKey</strong>: a Spotlight API
          key (<code>slx_…</code>), created in the
          <a
            href="https://spotlight.scaleflex.com"
            target="_blank"
            rel="noopener"
            >Spotlight dashboard</a
          >
          under Settings → API Keys.
        </p>
        <p>Optional:</p>
        <ul>
          <!-- <li><strong>theme</strong>: light (default) or dark</li> -->
          <li><strong>limit</strong>: maximum number of experiences (ex: 3)</li>
        </ul>
      </div>

      <template v-if="experiences.length > 0">
        <div class="xp-remove-all">
          <button
            type="button"
            @click="save([])"
          >
            Remove all experiences
          </button>
        </div>

        <VueDraggableNext
          class="xp-list"
          handle=".xp-drag-handle"
          :model-value="experiences"
          @update:model-value="save"
        >
          <div
            v-for="(experience, index) in experiences"
            :key="experience.id"
            class="xp-item"
            data-testid="experience"
          >
            <span
              class="xp-drag-handle"
              title="Drag to reorder"
              aria-hidden="true"
              >⠿</span
            >
            <img
              v-if="experience.thumbnail"
              :src="experience.thumbnail"
              alt=""
              class="xp-thumbnail"
            />
            <div
              v-else
              class="xp-thumbnail"
            />
            <div class="xp-item-text">
              <span
                class="xp-item-name"
                :title="experience.name"
                >{{ experience.name }}</span
              >
              <span>{{ TYPE_LABELS[experience.type] ?? experience.type }}</span>
              <span
                v-if="unavailableIds.includes(experience.id)"
                class="xp-unavailable"
                title="Not among the published experiences of this workspace: it was unpublished or deleted, or belongs to another workspace"
                >No longer available</span
              >
            </div>
            <button
              type="button"
              class="xp-icon-btn"
              :aria-label="`Preview ${experience.name}`"
              title="Preview"
              @click="openPreview(index)"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path
                  d="M15 12c0 1.654-1.346 3-3 3s-3-1.346-3-3 1.346-3 3-3 3 1.346 3 3zm9-.449s-4.252 8.449-11.985 8.449c-7.18 0-12.015-8.449-12.015-8.449s4.446-7.551 12.015-7.551c7.694 0 11.985 7.551 11.985 7.551zm-7 .449c0-2.757-2.243-5-5-5s-5 2.243-5 5 2.243 5 5 5 5-2.243 5-5z"
                />
              </svg>
            </button>
            <button
              type="button"
              class="xp-icon-btn xp-icon-btn-danger"
              :aria-label="`Remove ${experience.name}`"
              title="Remove"
              @click="removeExperience(experience.id)"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path
                  d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"
                />
              </svg>
            </button>
          </div>
        </VueDraggableNext>

        <div class="xp-total">
          Total: {{ experiences.length
          }}<template v-if="limit > 0"> / Limit: {{ limit }}</template>
        </div>
      </template>

      <p
        v-if="refreshError"
        class="xp-error"
        role="alert"
      >
        {{ refreshError }}
      </p>

      <ModalToggle
        v-if="apiKey"
        :add-disabled="isLimitReached || isRefreshing"
        :refresh-disabled="isRefreshing || experiences.length === 0"
        :is-refreshing="isRefreshing"
        @add="openPicker"
        @refresh="refresh"
      />
    </div>
  </template>
</template>
