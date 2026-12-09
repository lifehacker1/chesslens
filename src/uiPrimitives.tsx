import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { useHistoryBack } from "./appHistory";

export function ActionButton({
  className = "",
  variant,
  ...props
}: ComponentProps<"button"> & { variant?: "primary" | "secondary" }) {
  return (
    <button
      type="button"
      className={`ui-action ${variant === "primary" ? "primary" : ""} ${className}`.trim()}
      {...props}
    />
  );
}

export function SurfacePanel({
  className = "",
  ...props
}: ComponentProps<"section">) {
  return <section className={`ui-panel ${className}`.trim()} {...props} />;
}

export function ActionGroup({
  className = "",
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      role="group"
      className={`ui-action-group ${className}`.trim()}
      {...props}
    />
  );
}

export function TabStrip<T extends string>({
  items,
  active,
  onSelect,
  label,
  className = "",
}: {
  items: readonly { id: T; label: string }[];
  active: T;
  onSelect: (id: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={`ui-tab-strip ${className}`.trim()}
      role="group"
      aria-label={label}
    >
      {items.map((item) => (
        <button
          type="button"
          key={item.id}
          aria-pressed={active === item.id}
          onClick={() => onSelect(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function DialogShell({
  title,
  onClose,
  className = "games-dialog",
  children,
}: {
  title: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useHistoryBack(true, onClose, 5);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.showModal();
    return () => previous?.focus();
  }, []);
  return (
    <dialog
      className={`ui-dialog ${className}`.trim()}
      ref={ref}
      aria-label={title}
      onCancel={onClose}
    >
      <div className="games-heading">
        <h2>{title}</h2>
        <button
          type="button"
          className="ui-dialog-close"
          aria-label={`Close ${title}`}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function StatusBanner({
  tone = "status",
  className = "",
  children,
}: {
  tone?: "status" | "alert";
  className?: string;
  children: ReactNode;
}) {
  return (
    <p role={tone} className={`ui-banner ${className}`.trim()}>
      {children}
    </p>
  );
}
