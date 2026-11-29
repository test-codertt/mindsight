import { useEffect } from 'react'

/** Stops the page behind a full-screen sheet from scrolling (iPhone scroll bleed). */
export function useLockBodyScroll(): void {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])
}
