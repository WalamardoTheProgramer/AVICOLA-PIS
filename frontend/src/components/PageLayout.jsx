import { Children } from "react";
import { motion } from "motion/react";

const pageEntryTransition = {
    duration: 0.38,
    ease: [0.22, 1, 0.36, 1],
};

export const cardClassName =
    "rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/3";

export const fieldLabelClassName =
    "grid gap-1.5 text-sm font-semibold text-slate-700";

export const inputClassName =
    "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-olive focus-visible:ring-2 focus-visible:ring-olive/20";

export const primaryButtonClassName =
    "inline-flex min-h-11 items-center justify-center rounded-xl bg-olive px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButtonClassName =
    "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export default function PageLayout({
    eyebrow = "Gestión de finca",
    title,
    description,
    aside,
    compactTop = false,
    children,
}) {
    return (
        <main
            className={`bg-cream/25 px-4 sm:px-6 lg:px-8 ${
                compactTop
                    ? "pt-4 pb-7 sm:pt-6 sm:pb-9"
                    : "py-7 sm:py-9"
            }`}
        >
            <div className="mx-auto max-w-7xl">
                <header
                    className={`flex flex-col gap-5 border-b border-slate-200/80 sm:flex-row sm:items-start sm:justify-between ${
                        compactTop ? "mb-5 pb-5" : "mb-7 pb-6"
                    }`}
                >
                    <div className="min-w-0 max-w-3xl">
                        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#566545]">
                            {eyebrow}
                        </p>
                        <h1 className="mt-2 wrap-break-word text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                            {title}
                        </h1>
                        <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
                            {description}
                        </p>
                    </div>
                    {aside && <div className="shrink-0">{aside}</div>}
                </header>
                <div className="space-y-6">
                    {Children.toArray(children).map((child, index) => (
                        <motion.div
                            key={child.key ?? index}
                            initial={{ opacity: 0, y: 14 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.1 }}
                            transition={{
                                ...pageEntryTransition,
                                delay: Math.min(index * 0.05, 0.15),
                            }}
                        >
                            {child}
                        </motion.div>
                    ))}
                </div>
            </div>
        </main>
    );
}
