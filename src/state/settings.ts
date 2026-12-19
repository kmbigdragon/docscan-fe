import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AspectKey, DewarpMode, EnhanceMode, PdfPageSize } from '../types'

export interface Settings {
  defaultFilter: EnhanceMode
  defaultAspect: AspectKey
  /** Flattening of curved pages (open books) for new photos. */
  defaultDewarp: DewarpMode
  /** Capture automatically once the detected outline stays still. */
  autoCapture: boolean
  /**
   * Let docscan-ml's page segmentation model help on photos the classical detector is unsure about
   * (cluttered desk, white paper on a light table, covered page edges). Downloads ~0.5 MB once.
   */
  smartDetect: boolean
  /** Photos are downscaled to this longest side when imported. */
  maxSourceSide: number
  /** JPEG quality of scanned pages, 0..1. */
  jpegQuality: number
  pdfPageSize: PdfPageSize
}

export const DEFAULT_SETTINGS: Settings = {
  defaultFilter: 'magic',
  defaultAspect: 'auto',
  defaultDewarp: 'auto',
  autoCapture: true,
  smartDetect: true,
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
