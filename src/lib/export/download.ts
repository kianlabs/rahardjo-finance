/**
 * Triggers a browser download for a Blob through a temporary anchor and
 * revokes the object URL right after. No-ops outside a browser (SSR/tests).
 */
export function downloadBlob(filename: string, blob: Blob): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
