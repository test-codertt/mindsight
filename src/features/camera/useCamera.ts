import { useEffect, useRef, useState } from 'react'

interface Options {
  /** Called once if the live camera can't be used; the screen should switch to a photo. */
  onFail: (why: string) => void
  width?: number
  height?: number
}

/**
 * Opens the back camera into a <video>. Falls back (via onFail) when permission is blocked, there is no camera,
 * or no frames arrive within 4 s (installed iPhone web apps have had live-camera freezes, WebKit bug 273046).
 * The camera is switched off when the component using it goes away.
 */
export function useCamera({ onFail, width = 1280, height = 720 }: Options) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [live, setLive] = useState(false)
  const failRef = useRef(onFail)
  failRef.current = onFail

  useEffect(() => {
    let stream: MediaStream | null = null
    let watchdog: number | undefined
    let cancelled = false
    const video = videoRef.current!
    const markLive = () => setLive(true)
    video.addEventListener('playing', markLive)

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: width }, height: { ideal: height } },
          audio: false,
        })
      } catch (e) {
        const name = e instanceof DOMException ? e.name : ''
        failRef.current(
          name === 'NotAllowedError'
            ? 'Camera permission was blocked. Use a photo instead, or allow the camera in Settings.'
            : name === 'NotFoundError'
              ? 'No camera was found. Use a photo instead.'
              : "The live camera didn't start. Use a photo instead.",
        )
        return
      }
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      video.srcObject = stream
      // Don't wait on play(): with a frozen camera it never settles, and the watchdog must still run.
      video.play().catch(() => undefined)
      watchdog = window.setTimeout(() => {
        if (video.readyState < 2 || video.currentTime === 0) {
          failRef.current('The live camera seems stuck. Use a photo instead.')
        }
      }, 4000)
    }

    void start()
    return () => {
      cancelled = true
      window.clearTimeout(watchdog)
      video.removeEventListener('playing', markLive)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [width, height])

  return { videoRef, live }
}
