import { describe, expect, it, vi } from 'vitest'
import type { Screenshot } from '@shared/providers'
import { createScreenshotAttachment } from './attachment'

const shot: Screenshot = { dataBase64: 'QUJD', contentType: 'image/png' }

function setup(capture: () => Promise<Screenshot> = async () => shot) {
  const deps = { capture: vi.fn(capture), onChange: vi.fn(), log: { warn: vi.fn() } }
  return { attachment: createScreenshotAttachment(deps), deps }
}

describe('createScreenshotAttachment', () => {
  it('captures on the first toggle and reports that a screenshot is queued', async () => {
    const { attachment, deps } = setup()
    await attachment.toggle()
    expect(deps.capture).toHaveBeenCalledTimes(1)
    expect(deps.onChange).toHaveBeenLastCalledWith(true)
  })

  it('drops the queued screenshot on the second toggle without capturing again', async () => {
    const { attachment, deps } = setup()
    await attachment.toggle()
    await attachment.toggle()
    expect(deps.capture).toHaveBeenCalledTimes(1)
    expect(deps.onChange).toHaveBeenLastCalledWith(false)
    expect(attachment.take()).toBeNull()
  })

  it('hands the screenshot over once, then is empty', async () => {
    const { attachment, deps } = setup()
    await attachment.toggle()
    expect(attachment.take()).toEqual(shot)
    expect(deps.onChange).toHaveBeenLastCalledWith(false)
    expect(attachment.take()).toBeNull()
  })

  it('clear drops a queued screenshot and says so, and is quiet when nothing is queued', async () => {
    const { attachment, deps } = setup()
    attachment.clear()
    expect(deps.onChange).not.toHaveBeenCalled()
    await attachment.toggle()
    attachment.clear()
    expect(deps.onChange).toHaveBeenLastCalledWith(false)
    expect(attachment.take()).toBeNull()
  })

  it('takes nothing when nothing was queued', () => {
    const { attachment, deps } = setup()
    expect(attachment.take()).toBeNull()
    expect(deps.onChange).not.toHaveBeenCalled()
  })

  it('logs and queues nothing when the capture fails', async () => {
    const { attachment, deps } = setup(async () => {
      throw new Error('no display')
    })
    await attachment.toggle()
    expect(deps.log.warn).toHaveBeenCalledWith(expect.stringContaining('no display'))
    expect(deps.onChange).not.toHaveBeenCalled()
    expect(attachment.take()).toBeNull()
  })

  it('ignores a toggle while a capture is still running', async () => {
    let finish: (value: Screenshot) => void = () => {}
    const { attachment, deps } = setup(() => new Promise<Screenshot>((resolve) => (finish = resolve)))
    const first = attachment.toggle()
    await attachment.toggle()
    finish(shot)
    await first
    expect(deps.capture).toHaveBeenCalledTimes(1)
    expect(attachment.take()).toEqual(shot)
  })
})
