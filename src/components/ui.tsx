import Image from "next/image";
import Link from "next/link";
import logo from "@/assets/prox-logo.png";
import logoShort from "@/assets/prox-logo-short.png";
import type { ComponentProps, ReactNode } from "react";

/** The ProX logo. Made for dark backgrounds (it has a blue glow). */
export function Wordmark({ size = "sm", className = "" }: { size?: "sm" | "lg"; className?: string }) {
  const height = size === "lg" ? 76 : 36;
  return (
    <Image
      src={size === "lg" ? logo : logoShort}
      alt={size === "lg" ? "ProX Performance" : "ProX"}
      height={height}
      style={{ width: "auto", height }}
      priority
      className={className}
    />
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-card p-4 ${className}`}>{children}</section>
  );
}

/** Dark panel — the only place the cyan highlight colour is allowed */
export function HeroPanel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-hero p-5 text-white ${className}`}>{children}</section>
  );
}

const buttonBase =
  "inline-flex min-h-tap w-full items-center justify-center rounded-xl px-4 text-base font-semibold transition disabled:opacity-60";
const buttonVariants = {
  primary: "bg-accent text-white active:bg-accent-dark",
  secondary: "border border-line bg-card text-ink active:bg-page",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof buttonVariants }) {
  return <button className={`${buttonBase} ${buttonVariants[variant]} ${className}`} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: keyof typeof buttonVariants }) {
  return <Link className={`${buttonBase} ${buttonVariants[variant]} ${className}`} {...props} />;
}

export function Field({
  label,
  hint,
  ...input
}: ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-ink">{label}</span>
      <input
        className="min-h-tap w-full rounded-xl border border-line bg-card px-3 text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
        {...input}
      />
      {hint ? <span className="mt-1 block text-sm text-muted">{hint}</span> : null}
    </label>
  );
}

const controlClass =
  "min-h-tap w-full rounded-xl border border-line bg-card px-3 text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20";

export function SelectField({
  label,
  hint,
  children,
  ...select
}: ComponentProps<"select"> & { label: string; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-ink">{label}</span>
      <select className={controlClass} {...select}>
        {children}
      </select>
      {hint ? <span className="mt-1 block text-sm text-muted">{hint}</span> : null}
    </label>
  );
}

export function TextAreaField({
  label,
  hint,
  ...area
}: ComponentProps<"textarea"> & { label: string; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-ink">{label}</span>
      <textarea className={`${controlClass} min-h-28 py-2`} {...area} />
      {hint ? <span className="mt-1 block text-sm text-muted">{hint}</span> : null}
    </label>
  );
}

export function Tag({ tone, children }: { tone: "success" | "warning" | "danger" | "muted"; children: ReactNode }) {
  const tones = {
    success: "bg-success/10 text-success",
    warning: "bg-[#B54708]/10 text-[#B54708]",
    danger: "bg-danger/10 text-danger",
    muted: "bg-page text-muted",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function ProgressBar({ done, goal, label }: { done: number; goal: number; label: string }) {
  const pct = goal > 0 ? Math.min(100, Math.round((done / goal) * 100)) : 0;
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-line"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={goal}
      aria-valuenow={done}
      aria-label={label}
    >
      <div className={`h-full rounded-full ${goal > 0 && done >= goal ? "bg-success" : "bg-accent"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Notice({ tone, children }: { tone: "error" | "success" | "info"; children: ReactNode }) {
  const tones = {
    error: "border-danger/30 bg-danger/5 text-danger",
    success: "border-success/30 bg-success/5 text-success",
    info: "border-line bg-page text-muted",
  };
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-3 py-2 text-sm ${tones[tone]}`}>
      {children}
    </p>
  );
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-4">
      <h1 className="text-3xl text-ink">{children}</h1>
      {sub ? <p className="mt-1 text-muted">{sub}</p> : null}
    </header>
  );
}

export function ComingSoon({ title, phase, children }: { title: string; phase?: number; children: ReactNode }) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <HeroPanel>
        <p className="text-sm font-semibold uppercase tracking-wide text-highlight">{phase ? `Coming in phase ${phase}` : "Coming later"}</p>
        <p className="mt-2 text-white/85">{children}</p>
      </HeroPanel>
    </>
  );
}
