import { usePortraitPhone } from "./usePortraitPhone";
import type { CSSProperties } from "react";

const themes = {
  current: "Current theme",
  "obsidian-jade": "Obsidian Jade (Dark Glass)",
  "smoked-espresso": "Smoked Espresso (Dark Glass)",
  "abyssal-sapphire": "Abyssal Sapphire (Dark Glass)",
  jade: "Jade Glass",
  ivory: "Frosted Ivory",
  sky: "Sky Glass",
} as const;

const shortThemeLabels: Record<keyof typeof themes, string> = {
  current: "Current",
  "obsidian-jade": "Obsidian Jade",
  "smoked-espresso": "Smoked Espresso",
  "abyssal-sapphire": "Abyssal Sapphire",
  jade: "Jade Glass",
  ivory: "Frosted Ivory",
  sky: "Sky Glass",
};

const glassPresets: readonly {
  id: Exclude<keyof typeof themes, "current">;
  label: string;
  canvas: string;
  accent: string;
}[] = [
  {
    id: "obsidian-jade",
    label: "Obsidian Jade",
    canvas: "#07110d",
    accent: "#59d49d",
  },
  {
    id: "smoked-espresso",
    label: "Smoked Espresso",
    canvas: "#17100b",
    accent: "#d7a368",
  },
  {
    id: "abyssal-sapphire",
    label: "Abyssal Sapphire",
    canvas: "#08121e",
    accent: "#6cb4ff",
  },
  {
    id: "jade",
    label: "Jade Glass",
    canvas: "#e7f2ec",
    accent: "#246b51",
  },
  {
    id: "ivory",
    label: "Frosted Ivory",
    canvas: "#f4ece1",
    accent: "#735437",
  },
  {
    id: "sky",
    label: "Sky Glass",
    canvas: "#e8f0f8",
    accent: "#285f91",
  },
];

export type AppTheme = keyof typeof themes;
export type AppAppearance = { theme: AppTheme; solid: boolean };

export function themeMode(theme: AppTheme): "current" | "light" | "dark" {
  if (theme === "current") return "current";
  if (theme === "jade" || theme === "ivory" || theme === "sky") return "light";
  return "dark";
}

export const defaultAppearance: AppAppearance = {
  theme: "obsidian-jade",
  solid: false,
};

export function isAppAppearance(value: unknown): value is AppAppearance {
  const v = value as AppAppearance | null;
  return (
    !!v &&
    typeof v.theme === "string" &&
    Object.hasOwn(themes, v.theme) &&
    typeof v.solid === "boolean"
  );
}

export function AppAppearanceSettings({
  value,
  onChange,
  compact = false,
}: {
  value: AppAppearance;
  onChange: (next: AppAppearance) => void;
  compact?: boolean;
}) {
  const portrait = usePortraitPhone();
  const presets = (
    <div
      className="theme-preset-grid"
      role="group"
      aria-label="Glass theme presets"
    >
      {glassPresets.map((preset) => (
        <button
          type="button"
          key={preset.id}
          className="theme-preset-chip"
          aria-pressed={value.theme === preset.id}
          onClick={() => onChange({ ...value, theme: preset.id })}
        >
          <span
            className="theme-preset-orb"
            style={
              {
                "--orb-canvas": preset.canvas,
                "--orb-accent": preset.accent,
              } as CSSProperties
            }
            aria-hidden="true"
          />
          <span>{preset.label}</span>
        </button>
      ))}
    </div>
  );
  return (
    <section
      className={`app-appearance ${compact ? "compact" : "panel"}`}
      aria-label="App appearance"
    >
      {!compact && portrait && <h2>App appearance</h2>}
      {!compact && !portrait && (
        <>
          <div className="appearance-header">
            <h2>App appearance</h2>
            <span className="appearance-active-badge">
              {shortThemeLabels[value.theme]}
            </span>
          </div>
          <p className="muted">
            Choose a dark or light glass theme. Your board palette and pieces
            stay independent.
          </p>
          {presets}
        </>
      )}
      <label className="appearance-select-row">
        <span>Appearance</span>
        <select
          aria-label="App appearance theme"
          value={value.theme}
          onChange={(e) =>
            onChange({
              ...value,
              theme: e.target.value as AppAppearance["theme"],
            })
          }
        >
          {Object.entries(themes).map(([id, name]) => (
            <option key={id} value={id}>
              {portrait ? shortThemeLabels[id as AppTheme] : name}
            </option>
          ))}
        </select>
      </label>
      {!compact && portrait && (
        <details className="theme-preview">
          <summary>Preview glass themes</summary>
          {presets}
        </details>
      )}
      <label className="appearance-solid">
        <span>Solid surfaces</span>
        <input
          type="checkbox"
          checked={value.solid}
          onChange={(e) => onChange({ ...value, solid: e.target.checked })}
        />
      </label>
    </section>
  );
}
