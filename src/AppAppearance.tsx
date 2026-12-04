export type AppAppearance = { theme: "current" | "jade"; solid: boolean };
export const defaultAppearance: AppAppearance = {
  theme: "current",
  solid: false,
};
export function isAppAppearance(value: unknown): value is AppAppearance {
  const v = value as AppAppearance | null;
  return (
    !!v &&
    (v.theme === "current" || v.theme === "jade") &&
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
  return (
    <section
      className={`app-appearance ${compact ? "compact" : "panel"}`}
      aria-label="App appearance"
    >
      {!compact && (
        <>
          <h2>App appearance</h2>
          <p>
            Preview Jade Glass in New game. Your board and pieces keep their own
            preferences.
          </p>
        </>
      )}
      <label>
        Appearance{" "}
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
          <option value="current">Current theme</option>
          <option value="jade">Jade Glass preview</option>
        </select>
      </label>
      <label className="appearance-solid">
        <input
          type="checkbox"
          checked={value.solid}
          onChange={(e) => onChange({ ...value, solid: e.target.checked })}
        />
        Solid surfaces
      </label>
    </section>
  );
}
