import './index.css'
import React from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './components/ToastProvider'
import router from './router'

const appElement = document.getElementById('app') as HTMLElement | null
if (!appElement) {
  throw new Error('React root element not found in index.html')
}

const root = createRoot(appElement)
root.render(
  React.createElement(
    AuthProvider,
    null,
    React.createElement(
      ToastProvider,
      null,
      React.createElement(RouterProvider, { router })
    )
  )
)
