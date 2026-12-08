import { createContext, type ReactNode } from "react";

export type Os = "ios" | "android";

export const OsContext = createContext<Os>("ios");
export const FrameContext = createContext<{ os: Os }>({ os: "ios" });

export function DeviceFrame({
  os,
  className,
  children,
}: {
  os: Os;
  className?: string;
  children: ReactNode;
}) {
  return (
    <OsContext.Provider value={os}>
      <FrameContext.Provider value={{ os }}>
        <section
          data-os={os}
          className={`flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-canvas text-ink ${className ?? ""}`}
        >
          {children}
        </section>
      </FrameContext.Provider>
    </OsContext.Provider>
  );
}
