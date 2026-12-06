import { createTheme, type CSSVariablesResolver, type MantineColorsTuple } from '@mantine/core'

// Teal. Shade 6 is the primary color: white text on it stays above 4.5:1.
const brand: MantineColorsTuple = [
  '#e6f5f3',
  '#cceae6',
  '#99d5cd',
  '#66bfb4',
  '#3aab9e',
  '#1f998c',
  '#0f7f76',
  '#0c6a62',
  '#09554f',
  '#06403b',
]

// Cool charcoal greys, matched to the --app-* tokens in index.css.
const dark: MantineColorsTuple = [
  '#e6e7ec',
  '#c1c3cc',
  '#9a9dab',
  '#6e7180',
  '#3a3e4a',
  '#2c3039',
  '#22252d',
  '#191b21',
  '#121318',
  '#0b0c0f',
]

const fontFamily = "'Google Sans Variable', ui-sans-serif, system-ui, sans-serif"

export const theme = createTheme({
  primaryColor: 'brand',
  primaryShade: { light: 6, dark: 6 },
  colors: { brand, dark },
  fontFamily,
  headings: { fontFamily, fontWeight: '600' },
  defaultRadius: 'md',
  cursorType: 'pointer',
  components: {
    ActionIcon: { defaultProps: { variant: 'subtle', color: 'gray' } },
    Menu: { defaultProps: { radius: 'md', shadow: 'md', position: 'bottom-end', withinPortal: true } },
    Modal: {
      defaultProps: { radius: 'lg', centered: true, overlayProps: { backgroundOpacity: 0.45 } },
    },
    Drawer: { defaultProps: { overlayProps: { backgroundOpacity: 0.4 } } },
    Tooltip: { defaultProps: { withArrow: true, openDelay: 350, radius: 'md' } },
    TextInput: { defaultProps: { radius: 'md' } },
    Select: { defaultProps: { radius: 'md' } },
  },
})

/** Mantine surfaces (Modal, Menu, Drawer, Paper...) use the app's surface color. */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: { '--mantine-color-body': '#ffffff' },
  dark: { '--mantine-color-body': '#15171c' },
})
