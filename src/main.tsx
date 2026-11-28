import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router'

import '@/index.css'
import App from '@/App'
import { loadFonts } from '@/app/loadFonts'
import { preloadCurrentPageForReturningUser } from '@/app/pageChunks'
import { createQueryClient } from '@/app/queryClient'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/lib/auth/AuthProvider'

loadFonts()
preloadCurrentPageForReturningUser(window.location.pathname)
const queryClient = createQueryClient()
const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Root element #root tidak ditemukan')
}

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <TooltipProvider delayDuration={200}>
              <App />
            </TooltipProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
)
