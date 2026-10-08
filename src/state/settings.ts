import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AspectKey, EnhanceMode, PdfPageSize } from '../types'

export interface Settings {
  defaultFilter: EnhanceMode
  defaultAspect: AspectKey
  /** Capture automatically once the detected outline stays still. */
  autoCapture: boolean
  /** Photos are downscaled to this longest side when imported. */
  maxSourceSide: number
  /** JPEG quality of scanned pages, 0..1. */
  jpegQuality: number
  pdfPageSize: PdfPageSize
}

export const DEFAULT_SETTINGS: Settings = {
  defaultFilter: 'magic',
  defaultAspect: 'auto',
  autoCapture: true,
  maxSourceSide: 3000,
  jpegQuality: 0.88,
  pdfPageSize: 'auto',
}

interface SettingsStore extends Settings {
  update: (patch: Partial<Settings>) => void
  reset: () => void
}

/** User preferences, persisted in localStorage. */
export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (patch) => set(patch),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    { name: 'docscan-app:settings', version: 1 },
  ),
)

export const getSettings = (): Settings => useSettings.getState()
