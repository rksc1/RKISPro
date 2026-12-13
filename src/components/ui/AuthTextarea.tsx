import type { TextareaHTMLAttributes } from "react";

type AuthTextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
};

export function AuthTextarea({ label, id, className = "", ...props }: AuthTextareaProps) {
  const textareaId = id ?? props.name;

  return (
    <label className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 text-sm font-semibold" htmlFor={textareaId}>
      {label}
      <textarea
        id={textareaId}
        className={`ui-control min-h-28 w-full min-w-0 max-w-full py-3 font-normal ${className}`}
        {...props}
      />
    </label>
  );
}
