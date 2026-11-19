const FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap'

/**
 * Applies the Google Fonts stylesheet without blocking first paint. index.html preloads the same URL,
 * so this reuses the in-flight request. The CSP forbids inline onload handlers, hence a module.
 */
export function loadFonts(): void {
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = FONTS_HREF
  document.head.appendChild(link)
}
