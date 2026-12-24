import type { ReactNode } from "react";
import { LearnHeading } from "./LearnHeading";
import { SurfacePanel } from "./uiPrimitives";

// Shared scaffolding for new Learn activities; not a separate board or engine.
export function LearnLessonFrame({
  title,
  heading,
  back = "Back to Learn",
  detail,
  className = "",
  onBack,
  children,
}: {
  title: string;
  heading: string;
  back?: string;
  detail?: string;
  className?: string;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <LearnHeading title={title} back={back} onBack={onBack} detail={detail} />
      <SurfacePanel
        className={`learning-card learn-lesson-frame ${className}`.trim()}
        aria-label={heading}
      >
        {heading !== title && <h2>{heading}</h2>}
        {children}
      </SurfacePanel>
    </>
  );
}
