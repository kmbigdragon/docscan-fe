import { create } from 'zustand'

/** Whether the settings drawer is open (it can be opened from any page header). */
export const useSettingsDrawer = create<{ opened: boolean }>(() => ({ opened: false }))

export const openSettings = () => useSettingsDrawer.setState({ opened: true })
export const closeSettings = () => useSettingsDrawer.setState({ opened: false })
