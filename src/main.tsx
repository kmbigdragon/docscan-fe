// Google Sans, variable weight 400-700 (OFL). Browsers only download the subsets a page uses
// (Latin + Vietnamese here).
import '@fontsource-variable/google-sans'
import './index.css'

import { MantineProvider } from '@mantine/core'
import { ModalsProvider } from '@mantine/modals'
import { Notifications } from '@mantine/notifications'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { initScanner } from './scanner/client'
import { cssVariablesResolver, theme } from './theme'

initScanner()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="auto">
      <ModalsProvider>
        <Notifications position="bottom-center" limit={3} zIndex={500} />
        <App />
      </ModalsProvider>
    </MantineProvider>
  </StrictMode>,
)
