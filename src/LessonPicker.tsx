import { useState } from "react";
import { GameIcon } from "./GameIcon";
import { DialogShell } from "./uiPrimitives";

type LessonOption = {
  id: string;
  title: string;
  detail?: string;
  completed?: boolean;
};

export function LessonPicker({
  title,
  options,
  value,
  onSelect,
}: {
  title: string;
  options: LessonOption[];
  value: string;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((item) => item.id === value);
  return (
    <>
      <button
        type="button"
        className="lesson-picker"
        aria-haspopup="dialog"
        aria-label={title + " · " + current?.title}
        onClick={() => setOpen(true)}
      >
        <span>{current?.title}</span>
        <GameIcon name="next" />
      </button>
      {open && (
        <DialogShell title={title} onClose={() => setOpen(false)}>
          <div className="lesson-options">
            {options.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-current={item.id === value ? "true" : undefined}
                onClick={() => {
                  setOpen(false);
                  if (value !== item.id) onSelect(item.id);
                }}
              >
                <span>
                  {item.title}
                  {item.detail && <small>{item.detail}</small>}
                </span>
                {item.completed && <span aria-label="Completed">✓</span>}
              </button>
            ))}
          </div>
        </DialogShell>
      )}
    </>
  );
}
export function NextActivity({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="lesson-next" onClick={onClick}>
      Next · {label}
      <GameIcon name="next" />
    </button>
  );
}
