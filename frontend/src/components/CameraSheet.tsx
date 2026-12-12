import { useEffect, useRef, useState } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import { Sheet } from './Sheet'

interface CameraSheetProps {
  open: boolean
  onClose: () => void
  onCapture: (file: File) => void
  // when there's no camera or it's blocked
  onFallback: () => void
}

type Facing = 'environment' | 'user'

// live camera preview with a shutter button, for laptops and desktops
export function CameraSheet({ open, onClose, onCapture, onFallback }: CameraSheetProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [facing, setFacing] = useState<Facing>('environment')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [shot, setShot] = useState<{ file: File; url: string } | null>(null)

  useEffect(() => {
    if (!open || shot) return
    let cancelled = false
    setReady(false)
    setError(null)

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser can’t open the camera. Upload a photo instead.')
      return
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop())
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          void videoRef.current.play().then(() => setReady(true)).catch(() => setReady(true))
        }
      })
      .catch((err: DOMException) => {
        if (cancelled) return
        setError(
          err.name === 'NotAllowedError'
            ? 'Camera access was blocked. Allow it in your browser settings, or upload a photo instead.'
            : 'No camera was found. Upload a photo instead.',
        )
      })

    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [open, facing, shot])

  // forget the last shot when the sheet closes
  useEffect(() => {
    if (open) return
    setShot((s) => {
      if (s) URL.revokeObjectURL(s.url)
      return null
    })
  }, [open])

  function capture() {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    // the front camera preview is mirrored, so mirror the photo too
    if (facing === 'user') {
      ctx.translate(canvas.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (!blob) return setError('Couldn’t take the photo, try again.')
        const file = new File([blob], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' })
        setShot({ file, url: URL.createObjectURL(blob) })
      },
      'image/jpeg',
      0.85,
    )
  }

  function retake() {
    if (shot) URL.revokeObjectURL(shot.url)
    setShot(null)
  }

  function usePhoto() {
    if (!shot) return
    onCapture(shot.file)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={shot ? 'Use this photo?' : 'Take a photo'}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-forest-950">
        {shot ? (
          <img src={shot.url} alt="Photo you just took" className="absolute inset-0 size-full object-cover" />
        ) : (
          <video
            ref={videoRef}
            playsInline
            muted
            className={`absolute inset-0 size-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`}
          />
        )}
        {!shot && !ready && !error && (
          <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-mint-100">Opening camera…</span>
        )}
        {error && (
          <span className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm font-semibold text-mint-100">
            {error}
          </span>
        )}
      </div>

      {error ? (
        <Button
          variant="dark"
          onClick={() => {
            onClose()
            onFallback()
          }}
        >
          <Icon name="upload" size={18} />
          Upload a photo instead
        </Button>
      ) : shot ? (
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="soft" onClick={retake}>
            <Icon name="refresh" size={17} />
            Retake
          </Button>
          <Button onClick={usePhoto}>
            <Icon name="check" size={18} stroke={2.4} />
            Use photo
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2.5">
          <Button
            variant="soft"
            size="icon"
            aria-label="Switch camera"
            onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
          >
            <Icon name="refresh" size={18} />
          </Button>
          <Button className="flex-1" onClick={capture} disabled={!ready}>
            <Icon name="camera" size={18} />
            Take photo
          </Button>
        </div>
      )}
      <Button variant="soft" onClick={onClose}>
        Cancel
      </Button>
    </Sheet>
  )
}
