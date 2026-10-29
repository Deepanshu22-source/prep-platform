import { formatTime, calculateEstimatedPercentile } from '@/utils/helpers'

describe('formatTime utility', () => {
  it('formats 0 seconds as 00:00', () => {
    expect(formatTime(0)).toBe("00:00")
  })

  it('formats seconds under a minute with leading zero', () => {
    expect(formatTime(45)).toBe("00:45")
    expect(formatTime(9)).toBe("00:09")
  })

  it('formats exact minutes properly', () => {
    expect(formatTime(60)).toBe("01:00")
    expect(formatTime(120)).toBe("02:00")
  })

  it('formats minutes and seconds together', () => {
    expect(formatTime(65)).toBe("01:05")
    expect(formatTime(3599)).toBe("59:59")
  })

  it('handles negative numbers safely', () => {
    expect(formatTime(-10)).toBe("00:00")
  })
})

describe('calculateEstimatedPercentile utility', () => {
  it('returns a high percentile for perfect accuracy', () => {
    // 100 * 0.9 + 12 = 102 -> capped at 99.9
    expect(calculateEstimatedPercentile(100)).toBe("99.9")
  })

  it('returns a moderate percentile for 50% accuracy', () => {
    // 50 * 0.9 + 12 = 45 + 12 = 57.0
    expect(calculateEstimatedPercentile(50)).toBe("57.0")
  })

  it('bounds low accuracy to at least the 15th percentile', () => {
    // 0 * 0.9 + 12 = 12 -> bounded at 15
    expect(calculateEstimatedPercentile(0)).toBe("15.0")
  })
  
  it('handles out of bounds gracefully', () => {
    expect(calculateEstimatedPercentile(-50)).toBe("0.0")
    expect(calculateEstimatedPercentile(150)).toBe("0.0")
  })
})
