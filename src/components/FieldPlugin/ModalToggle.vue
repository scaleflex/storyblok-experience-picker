<script setup lang="ts">
defineProps<{
  addDisabled: boolean
  refreshDisabled: boolean
  isRefreshing: boolean
}>()

const emit = defineEmits<{
  add: []
  refresh: []
}>()
</script>

<template>
  <div class="xp-actions">
    <button
      type="button"
      class="btn"
      :disabled="addDisabled"
      @click="emit('add')"
    >
      Add experience
    </button>
    <button
      type="button"
      class="btn bg-green"
      :disabled="refreshDisabled"
      @click="emit('refresh')"
    >
      {{ isRefreshing ? 'Refreshing…' : 'Refresh' }}
    </button>
  </div>
</template>
