import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught an error:', error, info.componentStack)
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, error: null })
  }

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload()
    }
  }

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children
    }

    const devDetail = import.meta.env.DEV ? this.state.error?.message || String(this.state.error ?? '') : null

    return (
      <div className="flex min-h-[50vh] items-center justify-center p-4">
        <Card className="w-full max-w-md border-destructive/40">
          <CardHeader>
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
              <CardTitle>Terjadi kesalahan tampilan</CardTitle>
            </div>
            <CardDescription>
              Halaman ini mengalami kendala saat ditampilkan. Anda dapat mencoba lagi atau memuat ulang halaman.
            </CardDescription>
          </CardHeader>
          {devDetail && (
            <CardContent>
              <pre className="max-h-40 overflow-auto rounded-md bg-muted p-3 text-xs text-muted-foreground">
                {devDetail}
              </pre>
            </CardContent>
          )}
          <CardFooter className="flex flex-wrap gap-2">
            <Button type="button" variant="default" onClick={this.handleReset}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Coba lagi
            </Button>
            <Button type="button" variant="outline" onClick={this.handleReload}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Muat ulang halaman
            </Button>
          </CardFooter>
        </Card>
      </div>
    )
  }
}
