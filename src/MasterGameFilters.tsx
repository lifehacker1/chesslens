import { useMemo, useRef, useState } from "react";
import { GameIcon } from "./GameIcon";
import {
  ALL_MASTER_DATES,
  masterDateLabel,
  masterDateOptions,
  masterDateScopeLabel,
} from "./masterDateGroups";
import { ActionButton, ActionGroup, DialogShell } from "./uiPrimitives";

export type MasterResultFilterValue = "all" | "1-0" | "0-1" | "1/2-1/2";

const resultChoices: readonly {
  value: MasterResultFilterValue;
  label: string;
  name: string;
}[] = [
  { value: "all", label: "All", name: "All results" },
  { value: "1-0", label: "1-0", name: "White wins (1-0)" },
  { value: "0-1", label: "0-1", name: "Black wins (0-1)" },
  { value: "1/2-1/2", label: "Draw", name: "Draw" },
];

export function MasterResultFilter({
  value,
  onChange,
}: {
  value: MasterResultFilterValue;
  onChange: (value: MasterResultFilterValue) => void;
}) {
  return (
    <ActionGroup
      className="master-result-filter"
      aria-label="Game result filter"
      data-value={value}
    >
      {resultChoices.map((choice) => (
        <ActionButton
          key={choice.value}
          aria-label={choice.name}
          aria-pressed={choice.value === value}
          variant={choice.value === value ? "primary" : undefined}
          onClick={() => {
            if (choice.value !== value) onChange(choice.value);
          }}
        >
          {choice.label}
        </ActionButton>
      ))}
    </ActionGroup>
  );
}

export function MasterDateFilter({
  games,
  value,
  onChange,
}: {
  games: readonly { id: string; date: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { years, months, undated } = useMemo(
    () => masterDateOptions(games),
    [games],
  );
  const [open, setOpen] = useState(false);
  // This year is a navigation choice only. The catalogue query changes
  // only when the user explicitly applies a year, month or other scope.
  const [year, setYear] = useState<string>();
  const trigger = useRef<HTMLButtonElement>(null);
  const yearApply = useRef<HTMLButtonElement>(null);
  const yearChoice = useRef<HTMLButtonElement>(null);
  const fullLabel = masterDateScopeLabel(
    value === ALL_MASTER_DATES ? undefined : value,
  );
  const compactLabel = /^\d{4}-\d{2}$/.test(value)
    ? fullLabel.slice(0, 3) + " " + value.slice(0, 4)
    : fullLabel;

  function close() {
    setOpen(false);
    // The dialog's shared focus restoration covers the usual path. Explicitly
    // restore the date trigger after the modal has left the top layer.
    requestAnimationFrame(() =>
      trigger.current?.focus({ preventScroll: true }),
    );
  }

  function apply(next: string) {
    if (next !== value) onChange(next);
    close();
  }

  function chooseYear(next: string) {
    setYear(next);
    requestAnimationFrame(() => yearApply.current?.focus());
  }

  function showYears() {
    setYear(undefined);
    requestAnimationFrame(() => yearChoice.current?.focus());
  }

  return (
    <>
      <ActionButton
        ref={trigger}
        className="master-date-filter"
        aria-label="Game date filter"
        aria-description={fullLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-value={value}
        title={fullLabel}
        onClick={() => {
          const selectedYear = /^\d{4}(?:-\d{2})?$/.test(value)
            ? value.slice(0, 4)
            : undefined;
          setYear(
            selectedYear && years.includes(selectedYear)
              ? selectedYear
              : undefined,
          );
          setOpen(true);
        }}
      >
        <GameIcon name="calendar" />
        <span>{compactLabel}</span>
      </ActionButton>
      {open && (
        <DialogShell
          title="Game dates"
          onClose={close}
          className="games-dialog master-date-dialog"
        >
          <ActionGroup className="master-date-scopes" aria-label="Date scopes">
            <ActionButton
              aria-pressed={value === ALL_MASTER_DATES}
              variant={value === ALL_MASTER_DATES ? "primary" : undefined}
              onClick={() => apply(ALL_MASTER_DATES)}
            >
              All dates
            </ActionButton>
            {undated && (
              <ActionButton
                aria-pressed={value === "undated"}
                variant={value === "undated" ? "primary" : undefined}
                onClick={() => apply("undated")}
              >
                Undated
              </ActionButton>
            )}
          </ActionGroup>
          {year ? (
            <>
              <ActionButton
                className="master-date-other-year"
                onClick={showYears}
              >
                <GameIcon name="previous" /> Choose another year
              </ActionButton>
              <h3>{year}</h3>
              <ActionButton
                ref={yearApply}
                className="master-date-year-apply"
                aria-pressed={value === year}
                variant={value === year ? "primary" : undefined}
                onClick={() => apply(year)}
              >
                All of {year}
              </ActionButton>
              <ActionGroup className="master-date-grid" aria-label="Months">
                {months
                  .filter((month) => month.startsWith(year + "-"))
                  .map((month) => (
                    <ActionButton
                      key={month}
                      aria-label={masterDateLabel(month)}
                      aria-pressed={month === value}
                      variant={month === value ? "primary" : undefined}
                      onClick={() => apply(month)}
                    >
                      {masterDateLabel(month).slice(0, -5)}
                    </ActionButton>
                  ))}
              </ActionGroup>
            </>
          ) : (
            <>
              <h3>Choose a year</h3>
              <ActionGroup className="master-date-grid" aria-label="Years">
                {years.map((item, index) => (
                  <ActionButton
                    key={item}
                    ref={index === 0 ? yearChoice : undefined}
                    aria-label={item}
                    onClick={() => chooseYear(item)}
                  >
                    {item}
                  </ActionButton>
                ))}
              </ActionGroup>
            </>
          )}
        </DialogShell>
      )}
    </>
  );
}
