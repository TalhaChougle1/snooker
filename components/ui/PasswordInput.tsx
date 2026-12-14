"use client";

import { useState, useEffect, useRef, useId, forwardRef } from "react";
import { Eye, EyeOff } from "lucide-react";

type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  /** Use for credit password: disables autocomplete and password-manager saving */
  noCreditAutofill?: boolean;
  /** Auto-hide the value after this many seconds (default none; set 10 for credit password) */
  autoHideSeconds?: number;
};

const PasswordInput = forwardRef<HTMLInputElement, Props>(
  ({ label, error, noCreditAutofill, autoHideSeconds, id, className, onChange, ...props }, ref) => {
    const [show, setShow] = useState(false);
    const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const generatedId = useId();
    const inputId = id ?? generatedId;

    useEffect(() => {
      if (show && autoHideSeconds) {
        hideTimer.current = setTimeout(() => setShow(false), autoHideSeconds * 1000);
      }
      return () => { if (hideTimer.current) clearTimeout(hideTimer.current); };
    }, [show, autoHideSeconds]);

    useEffect(() => () => setShow(false), []);

    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-text-secondary">
            {label}
          </label>
        )}
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type={show ? "text" : "password"}
            autoComplete={noCreditAutofill ? "new-password" : props.autoComplete ?? "current-password"}
            data-1p-ignore={noCreditAutofill ? "true" : undefined}
            data-lpignore={noCreditAutofill ? "true" : undefined}
            onChange={onChange}
            {...props}
            className={[
              "w-full felt-input px-4 py-3 pr-12 text-sm",
              error ? "!border-danger-border ring-1 ring-danger-border/30" : "",
              className ?? "",
            ].join(" ")}
          />
          <button
            type="button"
            onClick={() => setShow(v => !v)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-text-muted hover:text-text-primary transition-colors min-h-0 min-w-0"
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-danger-text mt-1">{error}</p>
        )}
      </div>
    );
  }
);

PasswordInput.displayName = "PasswordInput";
export default PasswordInput;
