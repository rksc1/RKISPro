import type { TextareaHTMLAttributes } from "react";

type AuthTextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
};

export function AuthTextarea({ label, id, className = "", ...props }: AuthTextareaProps) {
  const textareaId = id ?? props.name;

  return (
    <label className="grid gap-2 text-sm font-semibold text-slate-100" htmlFor={textareaId}>
      {label}
      <textarea
        id={textareaId}
        className={`ui-control min-h-28 border-white/10 bg-slate-950/55 py-3 text-white placeholder:text-slate-500 focus:border-teal-300 focus:ring-teal-300/20 ${className}`}
        {...props}
      />
    </label>
  );
}
