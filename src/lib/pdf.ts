// Minimal PDF writer: one JPEG per page, embedded as-is (DCTDecode), so export is instant and
// lossless with respect to the stored scans.

import type { PdfPageSize } from '../types'

interface JpegInfo {
  width: number
  height: number
  components: number
}

const PAGE_SIZES: Record<Exclude<PdfPageSize, 'auto'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
}

/** Reads the frame header (SOFn) of a JPEG. */
export function readJpegInfo(bytes: Uint8Array): JpegInfo {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('Ảnh trang không phải JPEG')
  let i = 2
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) {
      i++
      continue
    }
    const marker = bytes[i + 1]
    if (marker === 0xff || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      i += marker === 0xff ? 1 : 2 // fill byte or marker without payload
      continue
    }
    const isFrameHeader = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
    if (isFrameHeader) {
      return {
        height: (bytes[i + 5] << 8) | bytes[i + 6],
        width: (bytes[i + 7] << 8) | bytes[i + 8],
        components: bytes[i + 9],
      }
    }
    i += 2 + ((bytes[i + 2] << 8) | bytes[i + 3])
  }
  throw new Error('JPEG không có khung ảnh (SOF)')
}

/** Page box and image placement in points. `auto` keeps the image proportions at A4 height. */
function layout({ width, height }: JpegInfo, pageSize: PdfPageSize) {
  if (pageSize === 'auto') {
    const scale = 841.89 / Math.max(width, height)
    const w = width * scale
    const h = height * scale
    return { pageWidth: w, pageHeight: h, x: 0, y: 0, w, h }
  }
  const [short, long] = PAGE_SIZES[pageSize]
  const [pageWidth, pageHeight] = width > height ? [long, short] : [short, long]
  const scale = Math.min(pageWidth / width, pageHeight / height)
  const w = width * scale
  const h = height * scale
  return { pageWidth, pageHeight, x: (pageWidth - w) / 2, y: (pageHeight - h) / 2, w, h }
}

const num = (value: number) => String(Math.round(value * 100) / 100)

/** PDF text string as UTF-16BE hex, so Vietnamese titles survive. */
function pdfText(text: string): string {
  let hex = 'FEFF'
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, '0')
  return `<${hex.toUpperCase()}>`
}

function pdfDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `D:${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

export function buildPdf(jpegs: Uint8Array<ArrayBuffer>[], options: { pageSize: PdfPageSize; title: string }): Blob {
  const encoder = new TextEncoder()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  const offsets: number[] = []
  let length = 0

  const write = (part: string | Uint8Array<ArrayBuffer>) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part
    chunks.push(bytes)
    length += bytes.length
  }
  const object = (id: number, body: string) => {
    offsets[id] = length
    write(`${id} 0 obj\n${body}\nendobj\n`)
  }

  // Objects: 1 catalog, 2 page tree, 3 info, then (page, content stream, image) per page.
  const pageId = (index: number) => 4 + index * 3
  const objectCount = pageId(jpegs.length)

  write('%PDF-1.4\n')
  write(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])) // binary marker comment
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, `<< /Type /Pages /Count ${jpegs.length} /Kids [${jpegs.map((_, i) => `${pageId(i)} 0 R`).join(' ')}] >>`)
  object(3, `<< /Title ${pdfText(options.title)} /Producer (docscan-app) /CreationDate (${pdfDate(new Date())}) >>`)

  jpegs.forEach((jpeg, index) => {
    const id = pageId(index)
    const info = readJpegInfo(jpeg)
    const { pageWidth, pageHeight, x, y, w, h } = layout(info, options.pageSize)
    const colorSpace = info.components === 1 ? 'DeviceGray' : info.components === 4 ? 'DeviceCMYK' : 'DeviceRGB'
    const content = `q ${num(w)} 0 0 ${num(h)} ${num(x)} ${num(y)} cm /Im0 Do Q`

    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(pageWidth)} ${num(pageHeight)}] ` +
        `/Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`,
    )
    object(id + 1, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`)

    offsets[id + 2] = length
    write(
      `${id + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${info.width} /Height ${info.height} ` +
        `/ColorSpace /${colorSpace} /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
    )
    write(jpeg)
    write('\nendstream\nendobj\n')
  })

  const xref = length
  let table = `xref\n0 ${objectCount}\n0000000000 65535 f \n`
  for (let id = 1; id < objectCount; id++) table += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  write(table)
  write(`trailer\n<< /Size ${objectCount} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`)

  return new Blob(chunks, { type: 'application/pdf' })
}
