import { Button, Drawer, Progress, SegmentedControl, Select, Slider, Switch } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconDatabase, IconRestore, IconShieldCheck, IconTrash } from '@tabler/icons-react'
import { useEffect, useState, type ReactNode } from 'react'
import { formatBytes } from '../lib/format'
import { useScannerStatus, type ModelStatus } from '../scanner/client'
import { clearAll } from '../storage/db'
import { useSettings } from '../state/settings'
import { closeSettings, useSettingsDrawer } from '../state/ui'
import { ASPECTS, DEWARP_MODES, FILTERS, type AspectKey, type DewarpMode, type EnhanceMode, type PdfPageSize } from '../types'
import { confirmDanger } from './dialogs'

export function SettingsDrawer() {
  const opened = useSettingsDrawer((state) => state.opened)
  const settings = useSettings()
  const version = useScannerStatus((state) => state.version)
  const model = useScannerStatus((state) => state.model)

  return (
    <Drawer
      opened={opened}
      onClose={closeSettings}
      position="right"
      size={420}
      title={<span className="text-lg font-bold">Cài đặt</span>}
      classNames={{ body: 'pb-10' }}
    >
      <Section title="Quét">
        <Field label="Bộ lọc mặc định" description="Áp dụng cho ảnh mới chụp hoặc nhập.">
          <Select
            data={FILTERS}
            value={settings.defaultFilter}
            onChange={(value) => value && settings.update({ defaultFilter: value as EnhanceMode })}
            allowDeselect={false}
            comboboxProps={{ withinPortal: true }}
          />
        </Field>
        <Field label="Tỉ lệ trang mặc định" description="Tự động: ước lượng từ 4 góc. Thẻ ID: CCCD, thẻ ngân hàng.">
          <SegmentedControl
            fullWidth
            data={ASPECTS}
            value={settings.defaultAspect}
            onChange={(value) => settings.update({ defaultAspect: value as AspectKey })}
          />
        </Field>
        <Field label="Nắn trang cong" description="Làm phẳng trang sách có gáy, giấy cong. Tự động: chỉ khi mép giấy cong rõ.">
          <SegmentedControl
            fullWidth
            data={DEWARP_MODES}
            value={settings.defaultDewarp}
            onChange={(value) => settings.update({ defaultDewarp: value as DewarpMode })}
          />
        </Field>
        <Switch
          className="mt-5"
          label="Tự động chụp"
          description="Chụp khi khung tài liệu được giữ yên khoảng 1 giây."
          checked={settings.autoCapture}
          onChange={(event) => settings.update({ autoCapture: event.currentTarget.checked })}
        />
        <Switch
          className="mt-5"
          label="Nhận diện nâng cao"
          description={
            <>
              Dùng thêm mô hình nhận diện trang (docscan-ml) cho ảnh khó: bàn bừa bộn, giấy trắng trên nền sáng, mép
              giấy bị che. Tải khoảng 0,5 MB một lần, chạy ngay trên thiết bị.
              <ModelState model={model} />
            </>
          }
          checked={settings.smartDetect}
          onChange={(event) => settings.update({ smartDetect: event.currentTarget.checked })}
        />
      </Section>

      <Section title="Chất lượng">
        <Field label="Độ phân giải ảnh gốc tối đa" description="Ảnh lớn hơn sẽ được thu nhỏ khi nhập. Cao hơn = nét hơn nhưng chậm và tốn dung lượng.">
          <SegmentedControl
            fullWidth
            data={[
              { value: '2000', label: '2000 px' },
              { value: '3000', label: '3000 px' },
              { value: '4000', label: '4000 px' },
            ]}
            value={String(settings.maxSourceSide)}
            onChange={(value) => settings.update({ maxSourceSide: Number(value) })}
          />
        </Field>
        <Field label={`Chất lượng JPEG: ${Math.round(settings.jpegQuality * 100)}%`}>
          <Slider
            min={60}
            max={100}
            step={1}
            value={Math.round(settings.jpegQuality * 100)}
            onChange={(value) => settings.update({ jpegQuality: value / 100 })}
            marks={[{ value: 70 }, { value: 80 }, { value: 90 }]}
            label={(value) => `${value}%`}
            className="mt-1"
          />
        </Field>
        <Field label="Khổ giấy PDF" description="Theo ảnh: mỗi trang giữ đúng tỉ lệ của bản quét.">
          <SegmentedControl
            fullWidth
            data={[
              { value: 'auto', label: 'Theo ảnh' },
              { value: 'a4', label: 'A4' },
              { value: 'letter', label: 'Letter' },
            ]}
            value={settings.pdfPageSize}
            onChange={(value) => settings.update({ pdfPageSize: value as PdfPageSize })}
          />
        </Field>
      </Section>

      <Section title="Dữ liệu">
        {opened && <StorageInfo />}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="default"
            leftSection={<IconRestore size={16} />}
            onClick={() => {
              settings.reset()
              notifications.show({ message: 'Đã khôi phục cài đặt mặc định' })
            }}
          >
            Khôi phục mặc định
          </Button>
          <Button
            variant="light"
            color="red"
            leftSection={<IconTrash size={16} />}
            onClick={() =>
              confirmDanger({
                title: 'Xoá toàn bộ tài liệu?',
                message: 'Mọi tài liệu đã quét trên trình duyệt này sẽ bị xoá vĩnh viễn. Không thể hoàn tác.',
                confirm: 'Xoá tất cả',
                onConfirm: () => {
                  void clearAll().then(() => notifications.show({ message: 'Đã xoá toàn bộ dữ liệu' }))
                },
              })
            }
          >
            Xoá toàn bộ dữ liệu
          </Button>
        </div>
      </Section>

      <p className="mt-8 text-center text-xs text-muted">
        Lõi xử lý: docscan {version ?? '…'} (C++ / OpenCV → WebAssembly)
        <br />
        {model.status === 'ready' && (
          <>
            Mô hình nhận diện trang: {model.info.name}, {formatParameters(model.info.parameters)} tham số (docscan-ml{' '}
            {model.info.version}, ncnn)
            <br />
          </>
        )}
        Tài liệu chỉ được lưu trong trình duyệt này (IndexedDB).
      </p>
    </Drawer>
  )
}

/** Download state of the model, under its switch; nothing once it is ready or turned off. */
function ModelState({ model }: { model: ModelStatus }) {
  if (model.status === 'loading') {
    return <span className="mt-1 block">Đang tải mô hình…</span>
  }
  if (model.status === 'error') {
    return (
      <span className="mt-1 block text-red-500">
        Không tải được mô hình ({model.error}). Ảnh vẫn được nhận diện theo cách thường; tắt rồi bật lại để thử lần nữa.
      </span>
    )
  }
  return null
}

const formatParameters = (count: number) =>
  `${(count / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`

function StorageInfo() {
  const [estimate, setEstimate] = useState<{ usage: number; quota: number; persisted: boolean } | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([navigator.storage?.estimate?.(), navigator.storage?.persisted?.()])
      .then(([info, persisted]) => {
        if (active && info) setEstimate({ usage: info.usage ?? 0, quota: info.quota ?? 0, persisted: !!persisted })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  if (!estimate) return <p className="text-sm text-muted">Không đọc được dung lượng lưu trữ.</p>
  const percent = estimate.quota ? (estimate.usage / estimate.quota) * 100 : 0
  return (
    <div className="rounded-lg border border-line bg-surface-2/60 p-4">
      <div className="flex items-center gap-2 text-sm font-medium">
        <IconDatabase size={16} className="text-brand-6" />
        Đã dùng {formatBytes(estimate.usage)}
        <span className="ml-auto text-xs font-normal text-muted">/ {formatBytes(estimate.quota)}</span>
      </div>
      <Progress value={Math.max(percent, 1)} size="sm" className="mt-3" />
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
        <IconShieldCheck size={14} className={estimate.persisted ? 'text-emerald-500' : undefined} />
        {estimate.persisted ? 'Lưu trữ bền vững: trình duyệt sẽ không tự xoá.' : 'Trình duyệt có thể xoá dữ liệu khi thiếu dung lượng.'}
      </p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-2 border-b border-line pb-6 last-of-type:border-b-0 [&+section]:pt-5">
      <h3 className="mb-1 text-xs font-semibold tracking-wider text-muted uppercase">{title}</h3>
      {children}
    </section>
  )
}

function Field({ label, description, children }: { label: string; description?: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <p className="text-sm font-medium">{label}</p>
      {description && <p className="mt-0.5 mb-2 text-xs text-muted">{description}</p>}
      <div className={description ? '' : 'mt-2'}>{children}</div>
    </div>
  )
}
