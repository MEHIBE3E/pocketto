import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "quiet" | "ghost" | "danger";
};

const buttonStyles = {
  primary: "bg-accent text-accent-ink",
  quiet: "border border-line bg-transparent text-ink",
  ghost: "bg-transparent text-muted hover:bg-raised hover:text-ink",
  danger: "bg-transparent text-danger hover:bg-raised",
};

export function Button({ variant = "quiet", className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium disabled:opacity-40",
        buttonStyles[variant],
        className,
      )}
      {...props}
    />
  );
}

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full min-w-0 rounded-md border border-line bg-canvas px-3 text-base text-ink outline-none placeholder:text-faint focus:border-accent",
        className,
      )}
      {...props}
    />
  );
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "min-h-24 w-full resize-none rounded-md border border-line bg-canvas px-3 py-3 text-base text-ink outline-none placeholder:text-faint focus:border-accent",
        className,
      )}
      {...props}
    />
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-2 text-sm text-muted">
      <span>{label}</span>
      {children}
    </label>
  );
}
