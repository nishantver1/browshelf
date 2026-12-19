import { expect, it, jest } from '@jest/globals'
import { listRequests, needsUpdate } from './lists'
import { defaults } from './preferences'
import { networkId } from './policy'
import { localDay } from '../../database/statistics'

const status = {
  failed: false,
  updated: 100,
  supported: 1000,
  skipped: 3,
  invalid: 1,
}
const report = { EasyList: status, EasyPrivacy: status }
it('coalesces updates, expires stuck calls and permits retries', async () => {
  jest.useFakeTimers()
  try {
    const sync = jest
      .fn<() => Promise<typeof report>>()
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValue(report)
    const request = listRequests({ sync, selectors: async () => [] })
    const first = request(3, true, true)
    expect(request(3, true, true)).toBe(first)
    const result = expect(first).rejects.toThrow('timeout')
    await jest.advanceTimersByTimeAsync(90001)
    await result
    expect(await request(3, true, true)).toEqual(report)
    expect(sync).toHaveBeenCalledTimes(2)
  } finally {
    jest.useRealTimers()
  }
})
it('checks only selected, failed or expired feeds', () => {
  expect(needsUpdate(report, 3, 101)).toBe(false)
  expect(needsUpdate(report, 1, 100 + 4 * 86400000)).toBe(true)
  const failed = { ...report, EasyList: { ...status, failed: true } }
  expect(needsUpdate(failed, 1, 101)).toBe(true)
  expect(needsUpdate(failed, 2, 101)).toBe(false)
})
it('keeps the native identifier backwards compatible and avoids passing URLs as game IDs', () => {
  const settings = {
    ...defaults,
    network: true,
    easyList: true,
    domains: ['game.example'],
  }
  expect(networkId(settings, 'on', false, 'one', 'wordle')).toBe(
    'browshelf-network-v1:game.example',
  )
  expect(networkId(settings, 'on', true)).toBe(
    'browshelf-network-v1:game.example;;1',
  )
  expect(networkId(settings, 'on', true, 'one', 'wordle')).toBe(
    'browshelf-network-v1:game.example;;1;one;wordle',
  )
  expect(networkId(settings, 'on', true, 'one', 'https://game.example')).toBe(
    'browshelf-network-v1:game.example;;1;one;',
  )
  expect(networkId(settings, 'off', true, 'one', 'wordle')).toBeUndefined()
})
it('buckets by device calendar date across a local midnight', () => {
  expect(
    localDay(new Date(2026, 0, 1, 0, 0)) -
      localDay(new Date(2025, 11, 31, 23, 59)),
  ).toBe(1)
})
