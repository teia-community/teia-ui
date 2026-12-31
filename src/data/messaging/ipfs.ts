import axios from 'axios'
import { MESSAGE_IMAGE_COMPRESSOR_OPTIONS } from '@constants'
import { isStillImage } from '@utils/still-image.mjs'

const MSG_IPFS_PROXY =
  import.meta.env.VITE_IPFS_MSG_UPLOAD_PROXY || 'https://ipfsmsg.teia.art'

const FALLBACK_GATEWAYS = [
  `${MSG_IPFS_PROXY}/ipfs/`,
  'https://ipfs.io/ipfs/',
  'https://gateway.pinata.cloud/ipfs/',
]

const MAX_UPLOAD_RETRIES = 2
const RETRY_DELAY_MS = 1000

/**
 * Convert an ipfs:// URI to an HTTP gateway URL
 * using the messaging IPFS proxy as primary gateway.
 */
export function msgIpfsToUrl(uri: string): string {
  const cid = uri.replace('ipfs://', '')
  return `${MSG_IPFS_PROXY}/ipfs/${cid}`
}

/**
 * Fetch JSON from IPFS with gateway fallback.
 * Tries the messaging proxy first, then public gateways.
 */
export async function fetchMsgIpfsJson<T>(uri: string): Promise<T> {
  const cid = uri.replace('ipfs://', '')

  for (const gateway of FALLBACK_GATEWAYS) {
    try {
      const res = await fetch(`${gateway}${cid}`)
      if (res.ok) {
        return (await res.json()) as T
      }
    } catch {
      // try next gateway
    }
  }

  throw new Error(`IPFS fetch failed for ${uri}: all gateways exhausted`)
}

/** Scale a still image down to what the site shows. Other files are returned as they are. */
async function shrinkImage(file: File): Promise<File | Blob> {
  try {
    const start = new Uint8Array(await file.slice(0, 65536).arrayBuffer())
    if (!isStillImage(file.type, start)) return file

    const { compressImage } = await import('@utils/mint')
    const smaller = await compressImage(file, {
      ...MESSAGE_IMAGE_COMPRESSOR_OPTIONS,
      // WebP keeps transparency; browsers that can't write it return a PNG
      mimeType: file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp',
      convertSize: Infinity,
    })
    return smaller.size < file.size ? smaller : file
  } catch (err) {
    console.warn('Could not resize the image, uploading the original', err)
    return file
  }
}

/**
 * Upload a file to the messaging IPFS proxy. Images are scaled down first.
 * Returns the raw CID string.
 * Retries up to MAX_UPLOAD_RETRIES times on failure.
 */
export async function uploadMsgFileToIPFS(
  file: File,
): Promise<string> {
  const form = new FormData()
  form.append('asset', await shrinkImage(file), file.name)

  let lastError: Error | undefined

  for (let attempt = 0; attempt <= MAX_UPLOAD_RETRIES; attempt++) {
    try {
      const res = await axios.post(`${MSG_IPFS_PROXY}/single`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return res.data.cid
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined
      if (status === 413) throw new Error('This file is too large to upload.')
      if (status === 429)
        throw new Error('Too many uploads, please try again in a minute.')
      lastError = err instanceof Error ? err : new Error(String(err))
      if (attempt < MAX_UPLOAD_RETRIES) {
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * (attempt + 1)))
      }
    }
  }

  throw new Error(
    `IPFS upload failed after ${MAX_UPLOAD_RETRIES + 1} attempts: ${lastError?.message}`
  )
}

/**
 * Upload a JSON object to the messaging IPFS proxy.
 * Returns the full ipfs:// URI.
 */
export async function uploadMsgJsonToIPFS(
  data: Record<string, unknown> | unknown[]
): Promise<string> {
  const blob = new Blob([JSON.stringify(data)], {
    type: 'application/json',
  })
  const file = new File([blob], 'metadata.json', {
    type: 'application/json',
  })
  const cid = await uploadMsgFileToIPFS(file)
  return `ipfs://${cid}`
}
