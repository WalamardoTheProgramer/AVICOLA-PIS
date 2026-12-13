import { Children } from "react";
import { motion } from "motion/react";

const pageEntryTransition = {
    duration: 0.42,
    ease: [0.22, 1, 0.36, 1],
};

export const cardClassName =
    "rounded-[1.35rem] border border-ink/10 bg-white/76 backdrop-blur-md shadow-[0_14px_34px_-22px_rgba(33,33,33,0.16)]";

export const fieldLabelClassName =
    "grid gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-ink/75";

export const inputClassName =
    "min-h-11 w-full rounded-xl border border-ink/15 bg-white/95 px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-ink outline-none transition placeholder:text-ink/40 focus:border-ink focus-visible:ring-2 focus-visible:ring-ink/15";

export const primaryButtonClassName =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-plaster transition-all duration-300 hover:bg-olive hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButtonClassName =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-ink/20 bg-white/80 px-5 py-2.5 text-sm font-semibold text-ink transition-all duration-300 hover:border-ink hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export default function PageLayout({
    eyebrow = "Gestión de finca",
    title,
    description,
    aside,
    compactTop = false,
    children,
}) {
    const words = typeof title === "string" ? title.trim().split(/\s+/) : [];
    const leadWords = words.length > 1 ? words.slice(0, -1).join(" ") : title;
    const accentWord = words.length > 1 ? words[words.length - 1] : null;

    return (
        <main
            className={`px-4 sm:px-6 lg:px-8 ${
                compactTop ? "pt-4 pb-8 sm:pt-6 sm:pb-11" : "py-8 sm:py-11"
            }`}
        >
            <div className="mx-auto max-w-7xl">
                <header
                    className={`flex flex-col gap-5 border-b border-ink/12 sm:flex-row sm:items-end sm:justify-between ${
                        compactTop ? "mb-5 pb-5" : "mb-8 pb-7"
                    }`}
                >
                    <div className="min-w-0 max-w-3xl">
                        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-ink/60">
                            <span className="size-1.5 rounded-full bg-olive" />
                            {eyebrow}
                        </p>
                        <h1 className="mt-2.5 wrap-break-word text-3xl font-bold tracking-tight text-ink sm:text-5xl sm:leading-[1.05]">
                            {accentWord ? (
                                <>
                                    {leadWords}{" "}
                                    <span className="font-editorial font-normal text-ink/90">
                                        {accentWord}
                                    </span>
                                </>
                            ) : (
                                title
                            )}
                        </h1>
                        {description && (
                            <p className="mt-3 max-w-2xl text-sm leading-6 text-ink/70 sm:text-base">
                                {description}
                            </p>
                        )}
                    </div>
                    {aside && <div className="shrink-0">{aside}</div>}
                </header>
                <div className="space-y-6">
                    {Children.toArray(children).map((child, index) => (
                        <motion.div
                            key={child.key ?? index}
                            initial={{ opacity: 0, y: 16 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.08 }}
                            transition={{
                                ...pageEntryTransition,
                                delay: Math.min(index * 0.05, 0.16),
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
