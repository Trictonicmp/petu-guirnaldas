import React from 'react'
import ReactDOM from 'react-dom/client'
import { FluentProvider, webLightTheme } from '@fluentui/react-components'
import { RouterProvider } from '@tanstack/react-router'
import { router } from './app/router'
import { OnboardingProvider } from './components/onboarding/OnboardingProvider'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <FluentProvider theme={webLightTheme}>
      <OnboardingProvider>
        <RouterProvider router={router} />
      </OnboardingProvider>
    </FluentProvider>
  </React.StrictMode>,
)
