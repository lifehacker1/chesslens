import type { ReactNode } from "react";
import { LearnHeading } from "./LearnHeading";
import { SurfacePanel } from "./uiPrimitives";

// Shared scaffolding for new Learn activities; not a separate board or engine.
export function LearnLessonFrame({
  title,
  heading,
  picker,
  detail,
  className = "",
  onBack,
  children,
}: {
  title: string;
  heading: string;
  picker?: ReactNode;
  detail?: string;
  className?: string;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <LearnHeading
        title={title}
        back="Back to Learn"
        onBack={onBack}
        detail={detail}
      />
      <SurfacePanel
        className={`learning-card learn-lesson-frame ${className}`.trim()}
        aria-label={heading}
      >
        {picker ?? <h2>{heading}</h2>}
        {children}
      </SurfacePanel>
    </>
  );
}
