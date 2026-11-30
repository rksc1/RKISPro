import type { TextareaHTMLAttributes } from "react";

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string;
};

export function Textarea({ label, id, className = "", error, ...props }: TextareaProps) {
  const textareaId = id ?? props.name;

  return (
    <label className="grid gap-1.5 text-sm font-semibold text-slate-700" htmlFor={textareaId}>
      {label}
      <textarea
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? (id ?? props.name) + "-error" : props["aria-describedby"]}
        id={textareaId}
        className={`ui-control w-full min-h-28 py-3 font-normal ${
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
