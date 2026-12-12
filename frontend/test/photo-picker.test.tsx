import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PhotoPicker } from '../src/components/PhotoPicker'
import { metaWith, renderPage } from './render'

function setup(meta = metaWith({ enabled: true, maxSizeMb: 1, acceptedTypes: ['image/jpeg', 'image/png'] })) {
  const onPick = vi.fn()
  const onError = vi.fn()
  const view = renderPage(<PhotoPicker file={null} removed={false} onPick={onPick} onRemove={() => {}} onError={onError} />, { meta })
  const upload = view.container.querySelector('input[type=file]:not([capture])') as HTMLInputElement
  return { onPick, onError, upload, view }
}

describe('PhotoPicker', () => {
  it('offers both the camera and an upload', () => {
    const { view } = setup()
    expect(screen.getByRole('button', { name: /take photo/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /upload/i })).toBeInTheDocument()
    // phones open the rear camera straight from this input
    expect(view.container.querySelector('input[capture="environment"]')).not.toBeNull()
  })

  it('accepts an allowed image', async () => {
    const { onPick, onError, upload } = setup()
    const photo = new File(['x'], 'bin.jpg', { type: 'image/jpeg' })
    await userEvent.upload(upload, photo)
    expect(onPick).toHaveBeenCalledWith(photo)
    expect(onError).not.toHaveBeenCalled()
  })

  it('refuses other file types', async () => {
    const { onPick, onError, upload } = setup()
    await userEvent.upload(upload, new File(['x'], 'notes.gif', { type: 'image/gif' }), { applyAccept: false })
    expect(onPick).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/please choose/i))
  })

  it('refuses photos over the size limit', async () => {
    const { onPick, onError, upload } = setup()
    const big = new File([new Uint8Array(2 * 1024 * 1024)], 'big.png', { type: 'image/png' })
    await userEvent.upload(upload, big)
    expect(onPick).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/too big/i))
  })

  it('says so when photo uploads are switched off', () => {
    setup(metaWith({ enabled: false, maxSizeMb: 5, acceptedTypes: [] }))
    expect(screen.getByText(/photo uploads aren.t available/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /take photo/i })).toBeNull()
  })
})
