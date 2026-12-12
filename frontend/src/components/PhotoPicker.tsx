import { useEffect, useRef, useState } from 'react'
import { useMeta } from '../hooks'
import { CameraSheet } from './CameraSheet'
import { Icon } from './Icon'

interface PhotoPickerProps {
  // current photo when editing
  currentUrl?: string | null
  file: File | null
  removed: boolean
  onPick: (file: File | null) => void
  onRemove: () => void
  error?: string
  onError: (message: string) => void
}

function typeLabel(mime: string) {
  return mime.replace('image/', '').toUpperCase().replace('JPEG', 'JPG')
}

// phones get their own camera app through the file input, which is nicer than a preview in the page
function isTouchDevice() {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
}

export function PhotoPicker({ currentUrl, file, removed, onPick, onRemove, error, onError }: PhotoPickerProps) {
  const { meta } = useMeta()
  const uploadRef = useRef<HTMLInputElement>(null)
  const captureRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)

  useEffect(() => {
    if (!file) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const upload = meta?.upload
  const shownUrl = preview ?? (removed ? null : currentUrl ?? null)
  const accepted = upload?.acceptedTypes ?? []

  function accept(picked: File | undefined) {
    if (!picked || !upload) return
    if (accepted.length && !accepted.includes(picked.type)) {
      return onError(`Please choose a ${accepted.map(typeLabel).join(', ')} image`)
    }
    if (picked.size > upload.maxSizeMb * 1024 * 1024) {
      return onError(`That photo is too big. The limit is ${upload.maxSizeMb} MB`)
    }
    onPick(picked)
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0]
    e.target.value = ''
    accept(picked)
  }

  function takePhoto() {
    if (isTouchDevice()) captureRef.current?.click()
    else setCameraOpen(true)
  }

  const inputs = (
    <>
      <input ref={uploadRef} type="file" accept={accepted.join(',')} onChange={handleChange} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <input
        ref={captureRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <CameraSheet open={cameraOpen} onClose={() => setCameraOpen(false)} onCapture={accept} onFallback={() => uploadRef.current?.click()} />
    </>
  )

  if (upload && !upload.enabled) {
    return (
      <p className="flex items-center gap-2 rounded-2xl border border-dashed border-line bg-white/60 px-4 py-3 text-[13px] text-muted">
        <Icon name="camera" size={16} />
        Photo uploads aren&rsquo;t available right now. You can still submit your report.
      </p>
    )
  }

  if (shownUrl) {
    return (
      <div className="flex flex-col gap-2">
        <div className="relative h-40 overflow-hidden rounded-2xl border border-line md:h-56">
          <img src={shownUrl} alt="Selected photo" className="absolute inset-0 size-full object-cover" />
          <div className="absolute right-2.5 bottom-2.5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onRemove}
              className="btn-press flex h-9 items-center gap-1.5 rounded-full bg-white/90 px-3 text-xs font-bold text-danger"
            >
              <Icon name="trash" size={14} />
              Remove
            </button>
            <button
              type="button"
              onClick={() => uploadRef.current?.click()}
              className="btn-press flex h-9 items-center gap-1.5 rounded-full bg-white/90 px-3 text-xs font-bold text-forest-800"
            >
              <Icon name="upload" size={14} />
              Upload
            </button>
            <button
              type="button"
              onClick={takePhoto}
              className="btn-press flex h-9 items-center gap-1.5 rounded-full bg-forest-800/90 px-3 text-xs font-bold text-white"
            >
              <Icon name="camera" size={14} />
              Retake
            </button>
          </div>
        </div>
        {error && <p className="text-[13px] font-medium text-danger">{error}</p>}
        {inputs}
      </div>
    )
  }

  const choice =
    'group flex h-[124px] flex-1 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-forest-600 bg-leaf-400/25 text-sm font-bold text-forest-800 transition-colors hover:bg-leaf-400/35'

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2.5">
        <button type="button" onClick={takePhoto} className={choice}>
          <span className="flex size-11 items-center justify-center rounded-xl bg-forest-800 text-leaf-400 transition-transform group-hover:-rotate-6 group-hover:scale-105">
            <Icon name="camera" size={22} stroke={1.8} />
          </span>
          Take photo
        </button>
        <button type="button" onClick={() => uploadRef.current?.click()} className={choice}>
          <span className="flex size-11 items-center justify-center rounded-xl bg-forest-800 text-leaf-400 transition-transform group-hover:rotate-6 group-hover:scale-105">
            <Icon name="upload" size={22} stroke={1.8} />
          </span>
          Upload
        </button>
      </div>
      {upload && (
        <span className="text-center text-xs font-medium text-muted">
          {accepted.map(typeLabel).join(', ')} · up to {upload.maxSizeMb} MB
        </span>
      )}
      {error && <p className="text-[13px] font-medium text-danger">{error}</p>}
      {inputs}
    </div>
  )
}
