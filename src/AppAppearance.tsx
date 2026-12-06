const themes = {
  current: "Current theme",
  jade: "Jade Glass preview",
  ivory: "Frosted Ivory",
  sky: "Sky Glass",
} as const;
export type AppAppearance = { theme: keyof typeof themes; solid: boolean };
export const defaultAppearance: AppAppearance = {
  theme: "current",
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
  return (
    <section
      className={`app-appearance ${compact ? "compact" : "panel"}`}
      aria-label="App appearance"
    >
      {!compact && (
        <>
          <h2>App appearance</h2>
          <p>
            Choose an app theme. Your board palette and pieces keep their own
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
          {Object.entries(themes).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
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
