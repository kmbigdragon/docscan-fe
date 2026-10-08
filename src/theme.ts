import { createTheme, type CSSVariablesResolver, type MantineColorsTuple } from '@mantine/core'

const brand: MantineColorsTuple = [
  '#eef0ff',
  '#dfe2ff',
  '#bcc2ff',
  '#979fff',
  '#7880fd',
  '#6169fa',
  '#5359f5',
  '#4447db',
  '#3a3dc4',
  '#2d30a3',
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

const fontFamily = "'Be Vietnam Pro', ui-sans-serif, system-ui, sans-serif"

export const theme = createTheme({
  primaryColor: 'brand',
  primaryShade: { light: 6, dark: 5 },
  colors: { brand, dark },
  fontFamily,
  headings: { fontFamily, fontWeight: '700' },
  defaultRadius: 'md',
  cursorType: 'pointer',
  components: {
    Button: { defaultProps: { radius: 'xl' } },
    ActionIcon: { defaultProps: { radius: 'xl', variant: 'subtle', color: 'gray' } },
    Menu: { defaultProps: { radius: 'md', shadow: 'lg', position: 'bottom-end', withinPortal: true } },
    Modal: {
      defaultProps: { radius: 'lg', centered: true, overlayProps: { blur: 6, backgroundOpacity: 0.45 } },
    },
    Drawer: { defaultProps: { overlayProps: { blur: 4, backgroundOpacity: 0.4 } } },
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
