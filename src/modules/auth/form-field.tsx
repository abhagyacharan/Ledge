"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type FormFieldProps = Omit<ComponentProps<typeof Input>, "id"> & {
  id: string;
  label: string;
  error?: string;
  /** Shown at the end of the label row, such as "Forgot password?". */
  labelAside?: ReactNode;
};

/**
 * Labelled input with an associated, announced error message. 44px tap target. A password field
 * gets a show or hide button at its end (O, 2026-12-10), like the ones in Settings.
 */
export function FormField({
  id,
  label,
  error,
  labelAside,
  className,
  type,
  "aria-describedby": describedBy,
  ...props
}: FormFieldProps) {
  const [shown, setShown] = useState(false);
  const errorId = `${id}-error`;
  const described = [error ? errorId : null, describedBy].filter(Boolean).join(" ");
  const isPassword = type === "password";
  const input = (
    <Input
      id={id}
      name={id}
      type={isPassword && shown ? "text" : type}
      className={`h-11 ${isPassword ? "pr-12" : ""} ${className ?? ""}`}
      aria-invalid={error ? true : undefined}
      {...props}
      aria-describedby={described || undefined}
    />
  );
  return (
    <div className="flex flex-col gap-2">
      {labelAside ? (
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={id}>{label}</Label>
          {labelAside}
        </div>
      ) : (
        <Label htmlFor={id}>{label}</Label>
      )}
      {isPassword ? (
        <div className="relative">
          {input}
          <button
            type="button"
            aria-label={shown ? "Hide password" : "Show password"}
            aria-pressed={shown}
            aria-controls={id}
            onClick={() => setShown((s) => !s)}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {shown ? (
              <EyeOff aria-hidden className="size-4" />
            ) : (
              <Eye aria-hidden className="size-4" />
            )}
          </button>
        </div>
      ) : (
        input
      )}
      {error ? (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
