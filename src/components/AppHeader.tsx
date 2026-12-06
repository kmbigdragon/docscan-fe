import {
  ActionIcon,
  Menu,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from "@mantine/core";
import {
  IconCheck,
  IconDeviceDesktop,
  IconMoon,
  IconSettings,
  IconSun,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useScannerStatus } from "../scanner/client";
import { openSettings } from "../state/ui";
import { Logo } from "./Logo";

export function AppHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/80 backdrop-blur-xl supports-backdrop-filter:bg-canvas/65">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        {children ?? <Logo />}
        <div className="flex-1" />
        <EngineStatus />
        <ThemeMenu />
        <Tooltip label="Cài đặt">
          <ActionIcon size="lg" aria-label="Cài đặt" onClick={openSettings}>
            <IconSettings size={20} stroke={1.7} />
          </ActionIcon>
        </Tooltip>
      </div>
    </header>
  );
}

function EngineStatus() {
  const { status, version, error, model } = useScannerStatus();
  const label =
    status === "ready"
      ? `DocScan v${version} · C++/OpenCV${model.status === "ready" ? " + AI" : ""}`
      : status === "error"
        ? "Lỗi tải WebAssembly"
        : "Đang tải WebAssembly…";
  const detail =
    model.status === "ready"
      ? "Bộ xử lý ảnh và mô hình AI nhận diện trang chạy ngay trong trình duyệt"
      : "Bộ xử lý ảnh chạy ngay trong trình duyệt";
  return (
    <Tooltip
      label={error ?? detail}
      multiline
      maw={260}
    >
      <div className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted md:flex">
        <span className="relative flex size-2">
          {status === "loading" && (
            <span className="absolute inset-0 animate-ping rounded-full bg-amber-400" />
          )}
          <span
            className={`relative size-2 rounded-full ${
              status === "ready"
                ? "bg-emerald-500"
                : status === "error"
                  ? "bg-red-500"
                  : "bg-amber-400"
            }`}
          />
        </span>
        {label}
      </div>
    </Tooltip>
  );
}

function ThemeMenu() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const computed = useComputedColorScheme("light");
  const options = [
    { value: "light", label: "Sáng", icon: IconSun },
    { value: "dark", label: "Tối", icon: IconMoon },
    { value: "auto", label: "Theo hệ thống", icon: IconDeviceDesktop },
  ] as const;

  return (
    <Menu width={190}>
      <Menu.Target>
        <ActionIcon size="lg" aria-label="Giao diện sáng/tối">
          {computed === "dark" ? (
            <IconMoon size={20} stroke={1.7} />
          ) : (
            <IconSun size={20} stroke={1.7} />
          )}
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Giao diện</Menu.Label>
        {options.map(({ value, label, icon: Icon }) => (
          <Menu.Item
            key={value}
            leftSection={<Icon size={16} />}
            rightSection={
              colorScheme === value ? <IconCheck size={14} /> : null
            }
            onClick={() => setColorScheme(value)}
          >
            {label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
