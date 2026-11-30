import type { InputHTMLAttributes } from "react";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};

export function Input({ label, id, className = "", error, ...props }: InputProps) {
  const inputId = id ?? props.name;

  return (
    <label className="grid gap-1.5 text-sm font-semibold text-slate-700" htmlFor={inputId}>
      {label}
      <input
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? (id ?? props.name) + "-error" : props["aria-describedby"]}
        id={inputId}
        className={`ui-control w-full font-normal ${
          error
            ? "border-red-500 bg-red-50 text-red-900"
            : "border-slate-300 bg-white text-slate-900 focus:border-brand"
        } ${className}`}
        {...props}
      />
      {error && <span id={(id ?? props.name) + "-error"} className="text-xs font-medium text-red-500">{error}</span>}
    </label>
  );
}
