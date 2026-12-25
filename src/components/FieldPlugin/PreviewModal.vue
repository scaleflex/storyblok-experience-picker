<script setup lang="ts">
import { computed } from 'vue'
import { TYPE_LABELS, aspectRatioOf } from './experience'
import type { Experience } from './experience'

const props = defineProps<{
  experiences: Experience[]
  index: number
}>()

const emit = defineEmits<{
  navigate: [index: number]
}>()

const current = computed(() => props.experiences[props.index])
const hasPrev = computed(() => props.index > 0)
const hasNext = computed(() => props.index < props.experiences.length - 1)

// As large as the area allows without leaving the experience's aspect ratio
const frameStyle = computed(() => {
  const ratio = aspectRatioOf(current.value.aspectRatio)
  return {
    width: `min(100%, calc((100vh - 120px) * ${ratio}))`,
    aspectRatio: String(ratio),
  }
})

const updatedAt = computed(() => {
  const date = new Date(current.value.updatedAt)
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString()
})
</script>

<template>
  <div class="xp-preview">
    <div class="xp-preview-header">
      <span class="xp-preview-title">{{ current.name }}</span>
      <a
        :href="current.embedCode.link"
        target="_blank"
        rel="noopener"
        >Open in new tab</a
      >
    </div>

    <div class="xp-preview-body">
      <div class="xp-preview-area">
        <button
          v-if="hasPrev"
          type="button"
          class="xp-nav-arrow xp-nav-prev"
          aria-label="Previous experience"
          @click="emit('navigate', index - 1)"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6z" />
          </svg>
        </button>

        <iframe
          :key="current.id"
          :src="current.embedCode.link"
          :title="current.name"
          :style="frameStyle"
          class="xp-preview-frame"
          allow="autoplay; fullscreen"
        />

        <button
          v-if="hasNext"
          type="button"
          class="xp-nav-arrow xp-nav-next"
          aria-label="Next experience"
          @click="emit('navigate', index + 1)"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z" />
          </svg>
        </button>
      </div>

      <dl class="xp-preview-sidebar">
        <dt>Name</dt>
        <dd>{{ current.name }}</dd>
        <dt>Type</dt>
        <dd>{{ TYPE_LABELS[current.type] ?? current.type }}</dd>
        <dt>Description</dt>
        <dd>{{ current.description || '-' }}</dd>
        <dt>Tags</dt>
        <dd>{{ current.tags.join(', ') || '-' }}</dd>
        <dt>Updated</dt>
        <dd>{{ updatedAt }}</dd>
        <dt>ID</dt>
        <dd class="xp-preview-id">{{ current.id }}</dd>
      </dl>
    </div>
  </div>
</template>
