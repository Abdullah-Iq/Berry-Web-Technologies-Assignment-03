import { useEffect, useRef } from "react";
import PhoneInputBase from "react-phone-number-input";
import "react-phone-number-input/style.css";
import SelectBase from "react-select";
import Creatable from "react-select/creatable";

const VARIANTS = {
  primary: "bg-rose-600 text-white hover:bg-rose-700",
  dark: "bg-slate-900 text-white hover:bg-slate-700",
  outline: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100",
  danger: "border border-rose-200 bg-white text-rose-700 hover:bg-rose-50",
  ghost: "text-slate-600 hover:bg-slate-100",
};
export const buttonClass = (variant = "primary", small = false) =>
  `inline-flex items-center justify-center gap-2 rounded-xl font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${small ? "px-3 py-1.5 text-xs" : "px-5 py-2.5 text-sm"} ${VARIANTS[variant]}`;

export const Button = ({ variant, small, busy, className = "", children, type = "button", disabled, ...props }) => (
  <button type={type} disabled={busy || disabled} className={`${buttonClass(variant, small)} ${className}`} {...props}>
    {busy ? "Please wait…" : children}
  </button>
);

export const Field = ({ label, hint, error, children, as: As = "label" }) => (
  <As className="block text-sm font-bold">
    {label}
    {children}
    {hint && <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span>}
    {error && <span role="alert" className="mt-1 block text-xs font-semibold text-rose-700">{error}</span>}
  </As>
);
export const Input = (props) => <input className="field font-normal" {...props} />;
export const Textarea = (props) => <textarea className="field font-normal" rows={4} {...props} />;

const selectClasses = {
  control: ({ isFocused }) => `mt-1.5 !min-h-[42px] !rounded-xl !text-sm !font-normal ${isFocused ? "!border-rose-500 !shadow-none ring-2 ring-rose-100" : "!border-slate-300"}`,
  menu: () => "!z-[1100] !text-sm !font-normal",
  option: ({ isSelected, isFocused }) => (isSelected ? "!bg-rose-600" : isFocused ? "!bg-rose-50 !text-slate-900" : ""),
};
/** react-select, using plain values instead of option objects. */
export function Select({ options, value, onChange, isMulti, creatable, ...props }) {
  const Component = creatable ? Creatable : SelectBase;
  const find = (v) => options.find((o) => o.value === v) || (v === undefined || v === "" || v === null ? null : { value: v, label: v });
  return (
    <Component options={options} isMulti={isMulti} classNames={selectClasses}
      value={isMulti ? (value || []).map(find) : find(value)}
      onChange={(next) => onChange(isMulti ? next.map((o) => o.value) : (next?.value ?? ""))} {...props} />
  );
}

export const PhoneInput = (props) => (
  <PhoneInputBase international defaultCountry="PK" className="field font-normal" {...props} onChange={(v) => props.onChange(v || "")} />
);

export const Badge = ({ tone = "slate", children }) => {
  const tones = {
    slate: "bg-slate-100 text-slate-700", rose: "bg-rose-50 text-rose-700", violet: "bg-violet-50 text-violet-700",
    green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-800",
  };
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${tones[tone]}`}>{children}</span>;
};
export const STATUS_TONES = {
  pending: "amber", confirmed: "green", completed: "violet", cancelled: "slate", declined: "rose", active: "green", paused: "slate",
  suspended: "rose", open: "amber", resolved: "green", dismissed: "slate", paid: "green", unpaid: "amber", refunded: "slate",
  "refund-pending": "amber", "refund-rejected": "rose", free: "slate", new: "amber", read: "slate", published: "green", draft: "slate", hidden: "rose",
};
export const Status = ({ value }) => <Badge tone={STATUS_TONES[value]}>{value.replace("-", " ")}</Badge>;

export function Avatar({ name = "?", src, size = "h-10 w-10" }) {
  if (src) return <img src={src} alt="" referrerPolicy="no-referrer" className={`${size} shrink-0 rounded-full object-cover`} />;
  return (
    <span aria-hidden="true" className={`${size} grid shrink-0 place-items-center rounded-full bg-violet-100 text-sm font-black text-violet-700`}>
      {name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
    </span>
  );
}
export const Spinner = ({ label = "Loading…" }) => (
  <div role="status" className="grid place-items-center gap-3 py-16 text-sm text-slate-500">
    <span className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-rose-600" />
    {label}
  </div>
);
export const Empty = ({ title, children, action }) => (
  <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
    <h3 className="font-bold">{title}</h3>
    {children && <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{children}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);
export const PageHeader = ({ title, children, action }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="text-2xl font-black sm:text-3xl">{title}</h1>
      {children && <p className="mt-1 text-sm text-slate-500">{children}</p>}
    </div>
    {action}
  </div>
);
export const Stars = ({ value, count }) => (
  <span className="text-sm font-semibold text-amber-700">{count ? `★ ${value.toFixed(1)} (${count})` : "New tutor"}</span>
);

/** Native <dialog>: traps focus and closes on Escape without extra code. */
export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}
      className={`m-auto max-h-[92vh] w-[calc(100%-2rem)] overflow-auto rounded-2xl p-6 shadow-2xl backdrop:bg-slate-900/60 ${wide ? "max-w-4xl" : "max-w-lg"}`}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-lg font-black">{title}</h2>
        <Button variant="ghost" small onClick={() => ref.current.close()}>Close</Button>
      </div>
      {children}
    </dialog>
  );
}
