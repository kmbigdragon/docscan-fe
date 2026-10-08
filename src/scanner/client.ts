import { create } from 'zustand'
import type { Method, ScannerApi, WorkerRequest, WorkerResponse } from './protocol'

let worker: Worker | undefined
let nextId = 1
const pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>()

function getWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('./scanner.worker.ts', import.meta.url), { type: 'module', name: 'docscan' })
  worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
    const response = event.data
    const call = pending.get(response.id)
    if (!call) return
    pending.delete(response.id)
    if (response.ok) call.resolve(response.result)
    else call.reject(new Error(response.error))
  })
  worker.addEventListener('error', (event) => {
    const error = new Error(event.message || 'Không khởi động được bộ xử lý ảnh')
    for (const call of pending.values()) call.reject(error)
    pending.clear()
  })
  return worker
}

function call<M extends Method>(
  method: M,
  payload: ScannerApi[M]['req'],
  transfer: Transferable[] = [],
): Promise<ScannerApi[M]['res']> {
  return new Promise((resolve, reject) => {
    const id = nextId++
    pending.set(id, { resolve: resolve as (value: unknown) => void, reject })
    getWorker().postMessage({ id, method, payload } as WorkerRequest, transfer)
  })
}

/** docscan running in a Web Worker. Every method is asynchronous and safe to call from the UI. */
export const scanner = {
  ingest: (payload: ScannerApi['ingest']['req']) => call('ingest', payload),
  detect: (payload: ScannerApi['detect']['req']) => call('detect', payload),
  /** The frame's pixels are transferred to the worker: don't reuse `frame` afterwards. */
  detectFrame: (frame: ImageData) => call('detectFrame', { frame }, [frame.data.buffer]),
  render: (payload: ScannerApi['render']['req']) => call('render', payload),
  variants: (payload: ScannerApi['variants']['req']) => call('variants', payload),
  release: (key: string) => call('release', { key }),
}

interface ScannerStatus {
  status: 'loading' | 'ready' | 'error'
  version?: string
  error?: string
}

export const useScannerStatus = create<ScannerStatus>(() => ({ status: 'loading' }))

/** Starts the worker and downloads the WebAssembly module ahead of the first scan. */
export function initScanner() {
  call('init', {}).then(
    ({ version }) => useScannerStatus.setState({ status: 'ready', version }),
    (error: Error) => useScannerStatus.setState({ status: 'error', error: error.message }),
  )
}
