import type { InputHTMLAttributes } from "react";

type AuthFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
};

export function AuthField({ label, id, className = "", ...props }: AuthFieldProps) {
  const inputId = id ?? props.name;

  return (
    <label className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 text-sm font-semibold" htmlFor={inputId}>
      {label}
      <input
        id={inputId}
        className={`ui-control w-full min-w-0 max-w-full font-normal ${className}`}
        {...props}
      />
    </label>
  );
}
