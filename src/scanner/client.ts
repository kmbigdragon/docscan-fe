import { create } from 'zustand'
import { getSettings, useSettings } from '../state/settings'
import type { Method, ModelInfo, ScannerApi, WorkerRequest, WorkerResponse } from './protocol'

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

type Request<M extends Method> = Omit<ScannerApi[M]['req'], 'useModel'>

/** Detections may use docscan-ml unless the user turned "smart detection" off. */
const modelAllowed = () => getSettings().smartDetect

/** docscan running in a Web Worker. Every method is asynchronous and safe to call from the UI. */
export const scanner = {
  ingest: (payload: Request<'ingest'>) => call('ingest', { ...payload, useModel: modelAllowed() }),
  detect: (payload: Request<'detect'>) => call('detect', { ...payload, useModel: modelAllowed() }),
  /** The frame's pixels are transferred to the worker: don't reuse `frame` afterwards. */
  detectFrame: (frame: ImageData) => call('detectFrame', { frame, useModel: modelAllowed() }, [frame.data.buffer]),
  trace: (payload: ScannerApi['trace']['req']) => call('trace', payload),
  render: (payload: ScannerApi['render']['req']) => call('render', payload),
  variants: (payload: ScannerApi['variants']['req']) => call('variants', payload),
  release: (key: string) => call('release', { key }),
}

/** docscan-ml, the page segmentation model; `off` when smart detection is turned off. */
export type ModelStatus =
  | { status: 'off' }
  | { status: 'loading' }
  | { status: 'ready'; info: ModelInfo }
  | { status: 'error'; error: string }

interface ScannerStatus {
  status: 'loading' | 'ready' | 'error'
  version?: string
  error?: string
  model: ModelStatus
}

export const useScannerStatus = create<ScannerStatus>(() => ({
  status: 'loading',
  model: getSettings().smartDetect ? { status: 'loading' } : { status: 'off' },
}))

const setModel = (model: ModelStatus) => useScannerStatus.setState({ model })

/** Loads docscan-ml in the background once the core is up, if smart detection is on. */
function syncModel() {
  if (!getSettings().smartDetect) return setModel({ status: 'off' })
  const { status, model } = useScannerStatus.getState()
  if (status !== 'ready' || model.status === 'ready') return
  setModel({ status: 'loading' })
  call('loadModel', {}).then(
    (info) => setModel(getSettings().smartDetect ? { status: 'ready', info } : { status: 'off' }),
    (error: Error) => setModel(getSettings().smartDetect ? { status: 'error', error: error.message } : { status: 'off' }),
  )
}

/** Starts the worker and downloads the WebAssembly modules ahead of the first scan. */
export function initScanner() {
  call('init', {}).then(
    ({ version }) => {
      useScannerStatus.setState({ status: 'ready', version })
      syncModel()
    },
    (error: Error) => useScannerStatus.setState({ status: 'error', error: error.message, model: { status: 'off' } }),
  )
  useSettings.subscribe((settings, previous) => {
    if (settings.smartDetect !== previous.smartDetect) syncModel()
  })
}
