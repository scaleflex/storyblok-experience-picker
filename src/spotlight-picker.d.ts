import type { PickerResult } from './components/FieldPlugin/experience'

declare global {
  interface Window {
    /** Set by experiences-picker.min.js, see https://spotlight.scaleflex.com/docs/experience-picker */
    SpotlightPicker?: {
      open(options: {
        apiKey: string
        appUrl?: string
        theme?: 'light' | 'dark'
        container?: HTMLElement
        onSelect?: (result: PickerResult) => void
        onCancel?: () => void
        onError?: (error: { message: string; code?: string }) => void
      }): { close: () => void; destroy: () => void }
    }
  }
}
