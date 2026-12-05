export interface TermsTocItem {
  id: string
  title: string
}

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

const SHA256_H0 = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
  0x1f83d9ab, 0x5be0cd19,
])

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits))
}

function encodeUtf8(text: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text)
  }

  const bytes: number[] = []
  for (let i = 0; i < text.length; i++) {
    let code = text.charCodeAt(i)
    if (code < 0x80) {
      bytes.push(code)
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
    } else if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00)
        i++
        bytes.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f),
        )
      } else {
        bytes.push(0xef, 0xbf, 0xbd)
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      bytes.push(0xef, 0xbf, 0xbd)
    } else {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      )
    }
  }
  return new Uint8Array(bytes)
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = ''
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0')
  }
  return hex
}

function sha256FallbackHex(bytes: Uint8Array): string {
  const len = bytes.length
  const paddedLen = Math.ceil((len + 9) / 64) * 64
  const padded = new Uint8Array(paddedLen)
  padded.set(bytes)
  padded[len] = 0x80

  const highBits = Math.floor(len / 0x20000000)
  const lowBits = (len << 3) >>> 0
  const view = new DataView(padded.buffer)
  view.setUint32(paddedLen - 8, highBits, false)
  view.setUint32(paddedLen - 4, lowBits, false)

  const h = new Uint32Array(SHA256_H0)
  const w = new Uint32Array(64)

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false)
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0
    }

    let a = h[0]
    let b = h[1]
    let c = h[2]
    let d = h[3]
    let e = h[4]
    let f = h[5]
    let g = h[6]
    let hh = h[7]

    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const temp1 = (hh + s1 + ch + SHA256_K[i] + w[i]) | 0
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (s0 + maj) | 0

      hh = g
      g = f
      f = e
      e = (d + temp1) | 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) | 0
    }

    h[0] = (h[0] + a) | 0
    h[1] = (h[1] + b) | 0
    h[2] = (h[2] + c) | 0
    h[3] = (h[3] + d) | 0
    h[4] = (h[4] + e) | 0
    h[5] = (h[5] + f) | 0
    h[6] = (h[6] + g) | 0
    h[7] = (h[7] + hh) | 0
  }

  let out = ''
  for (let i = 0; i < 8; i++) {
    out += (h[i] >>> 0).toString(16).padStart(8, '0')
  }
  return out
}

export function normalizeCanonicalMarkdown(text: string): string {
  return text
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .trim()
}

export async function computeSha256Hex(markdown: string): Promise<string> {
  const canonical = normalizeCanonicalMarkdown(markdown)
  const bytes = encodeUtf8(canonical)
  const subtle = globalThis.crypto?.subtle

  if (subtle) {
    try {
      const digest = await subtle.digest('SHA-256', bytes as BufferSource)
      return bytesToHex(new Uint8Array(digest))
    } catch {
      return sha256FallbackHex(bytes)
    }
  }

  return sha256FallbackHex(bytes)
}

export function shortSha256(hash: string): string {
  if (hash.length >= 12) {
    return `${hash.slice(0, 8)}…${hash.slice(-4)}`
  }
  return hash
}

export function slugifyHeading(text: string): string {
  const slug = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return slug || 'secao'
}

export function extractTermsToc(canonicalMarkdown: string): TermsTocItem[] {
  const lines = canonicalMarkdown.split(/\r?\n/)
  const toc: TermsTocItem[] = []
  const slugCounts = new Map<string, number>()
  const usedIds = new Set<string>()

  let activeFenceChar: string | null = null
  let activeFenceLength = 0

  for (const line of lines) {
    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/)
    if (fenceMatch) {
      const fence = fenceMatch[1]
      const fenceChar = fence[0]
      const rest = fenceMatch[2]

      if (!activeFenceChar) {
        if (!(fenceChar === '`' && rest.includes('`'))) {
          activeFenceChar = fenceChar
          activeFenceLength = fence.length
          continue
        }
      } else if (
        fenceChar === activeFenceChar &&
        fence.length >= activeFenceLength &&
        rest.trim() === ''
      ) {
        activeFenceChar = null
        activeFenceLength = 0
        continue
      }
    }

    if (activeFenceChar) {
      continue
    }

    const headingMatch = line.match(/^##\s+(.+?)\s*#*$/)
    if (!headingMatch) {
      continue
    }

    const title = headingMatch[1].replace(/\*\*|\*|`/g, '').trim()
    if (!title) {
      continue
    }

    const baseSlug = slugifyHeading(title)
    let id = baseSlug
    if (usedIds.has(id)) {
      let suffix = Math.max(2, (slugCounts.get(baseSlug) ?? 1) + 1)
      while (usedIds.has(`${baseSlug}-${suffix}`)) {
        suffix += 1
      }
      slugCounts.set(baseSlug, suffix)
      id = `${baseSlug}-${suffix}`
    } else {
      slugCounts.set(baseSlug, 1)
    }
    usedIds.add(id)
    toc.push({ id, title })
  }

  return toc
}

function hasAsciiControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) {
      return true
    }
  }
  return false
}

export function sanitizeTermsHref(href: string | undefined): string | null {
  if (!href) {
    return null
  }

  const trimmed = href.trim()
  if (!trimmed || hasAsciiControlChars(trimmed)) {
    return null
  }

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
      return null
    }
    try {
      const resolved = new URL(trimmed, 'https://civitas.invalid')
      return resolved.origin === 'https://civitas.invalid' ? trimmed : null
    } catch {
      return null
    }
  }

  try {
    const parsed = new URL(trimmed)
    if (ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      return trimmed
    }
  } catch {
    return null
  }

  return null
}
