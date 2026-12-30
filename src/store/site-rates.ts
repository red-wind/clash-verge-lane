import isFQDN from 'validator/es/lib/isFQDN'

const RATE_WINDOW = 5000
const RETENTION = 60_000
const MAX_SITES = 256

interface Site {
  app: string
  host: string
  exit: 'direct' | 'proxy' | 'unknown'
  node: string
}

interface Transfer {
  start: number
  end: number
  upload: number
  download: number
}

interface Series extends Site {
  points: Transfer[]
}

export interface SiteRate extends Site {
  upload: number
  download: number
  bytes: number
}

export class SiteRates {
  private readonly series = new Map<string, Series>()
  private since = 0
  private now = 0

  clear() {
    this.series.clear()
    this.since = 0
    this.now = 0
  }

  advance(now: number, reset: boolean) {
    if (reset) {
      this.clear()
      this.since = now
    }
    this.now = now
    for (const [key, { points }] of this.series) {
      while (points.length && points[0].end <= now - RETENTION) points.shift()
      if (!points.length) this.series.delete(key)
    }
  }

  record(site: Site, start: number, upload: number, download: number) {
    const domain =
      typeof site.host === 'string'
        ? site.host.trim().toLowerCase().replace(/\.$/u, '')
        : ''
    const host = domain && isFQDN(domain) ? domain : ''
    const key = JSON.stringify([site.app, host, site.exit, site.node])
    const row = this.series.get(key) ?? { ...site, host, points: [] }
    const previous = row.points.at(-1)
    if (
      previous &&
      (previous.end === this.now || this.now - previous.start < 250)
    ) {
      previous.end = this.now
      previous.upload += upload
      previous.download += download
      return
    }
    row.points.push({ start, end: this.now, upload, download })
    this.series.delete(key)
    this.series.set(key, row)
    if (this.series.size > MAX_SITES) {
      const oldest = this.series.keys().next().value
      if (oldest !== undefined) this.series.delete(oldest)
    }
  }

  read(): SiteRate[] {
    const elapsed = Math.min(this.now - this.since, RATE_WINDOW)
    if (elapsed < 1000) return []
    const cutoff = this.now - elapsed
    return Array.from(this.series.values(), ({ points, ...site }) => {
      let upload = 0
      let download = 0
      let bytes = 0
      for (const point of points) {
        bytes += point.upload + point.download
        if (point.end <= cutoff) continue
        const share =
          point.start >= cutoff
            ? 1
            : (point.end - cutoff) / (point.end - point.start)
        upload += point.upload * share
        download += point.download * share
      }
      return {
        ...site,
        upload: (upload * 1000) / elapsed,
        download: (download * 1000) / elapsed,
        bytes,
      }
    })
  }
}
