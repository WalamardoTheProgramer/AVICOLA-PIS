import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export default function FormDialog({
    open,
    onClose,
    title,
    description,
    hasUnsavedChanges = false,
    closeConfirmationMessage = "Tienes cambios sin guardar. ¿Deseas cerrar el formulario?",
    children,
}) {
    const titleId = useId();
    const descriptionId = useId();
    const panelRef = useRef(null);
    const onCloseRef = useRef(onClose);
    const hasUnsavedChangesRef = useRef(hasUnsavedChanges);
    const closeConfirmationMessageRef = useRef(closeConfirmationMessage);
    const requestCloseRef = useRef(onClose);
    const shouldReduceMotion = useReducedMotion();
    onCloseRef.current = onClose;
    hasUnsavedChangesRef.current = hasUnsavedChanges;
    closeConfirmationMessageRef.current = closeConfirmationMessage;
    requestCloseRef.current = () => {
        if (
            hasUnsavedChangesRef.current &&
            !window.confirm(closeConfirmationMessageRef.current)
        ) {
            return;
        }
        onCloseRef.current();
    };

    useEffect(() => {
        if (!open) return undefined;

        const previouslyFocused = document.activeElement;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const dialogBody =
            panelRef.current?.querySelector("form") ??
            panelRef.current?.querySelector("header")?.nextElementSibling;
        const firstBodyControl = dialogBody?.querySelector(
            "input:not([type='hidden']):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])",
        );
        firstBodyControl?.focus();

        function handleKeyDown(event) {
            if (event.key === "Escape") {
                event.preventDefault();
                requestCloseRef.current();
                return;
            }

            if (event.key !== "Tab" || !panelRef.current) return;
            const focusable = panelRef.current.querySelectorAll(
                "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
            );
            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (!first || !last) {
                event.preventDefault();
            } else if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }

        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;
            if (previouslyFocused instanceof HTMLElement) {
                previouslyFocused.focus();
            }
        };
    }, [open]);

    return createPortal(
        <AnimatePresence>
            {open && (
                <motion.div
                    data-lenis-prevent
                    className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/45 p-3 backdrop-blur-sm sm:p-6"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            requestCloseRef.current();
                        }
                    }}
                >
                    <motion.section
                        ref={panelRef}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={titleId}
                        aria-describedby={
                            description ? descriptionId : undefined
                        }
                        initial={{
                            opacity: 0,
                            y: shouldReduceMotion ? 0 : 14,
                            scale: shouldReduceMotion ? 1 : 0.98,
                        }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{
                            opacity: 0,
                            y: shouldReduceMotion ? 0 : 8,
                            scale: shouldReduceMotion ? 1 : 0.99,
                        }}
                        transition={{
                            duration: shouldReduceMotion ? 0 : 0.2,
                            ease: [0.22, 1, 0.36, 1],
                        }}
                        className="my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl shadow-slate-950/20 outline-none sm:max-h-[calc(100dvh-3rem)] sm:p-7"
                        onMouseDown={(event) => event.stopPropagation()}
                        onClickCapture={(event) => {
                            const closeControl =
                                event.target instanceof Element
                                    ? event.target.closest(
                                          "[data-dialog-close]",
                                      )
                                    : null;
                            if (
                                !closeControl ||
                                !panelRef.current?.contains(closeControl) ||
                                !hasUnsavedChangesRef.current
                            ) {
                                return;
                            }
                            if (
                                !window.confirm(
                                    closeConfirmationMessageRef.current,
                                )
                            ) {
                                event.preventDefault();
                                event.stopPropagation();
                            }
                        }}
                    >
                        <header className="mb-5 flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                            <div>
                                <h2
                                    id={titleId}
                                    className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
                                >
                                    {title}
                                </h2>
                                {description && (
                                    <p
                                        id={descriptionId}
                                        className="mt-1 text-sm leading-6 text-slate-600"
                                    >
                                        {description}
                                    </p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => requestCloseRef.current()}
                                aria-label="Cerrar ventana"
                                className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive"
                            >
                                <svg
                                    aria-hidden="true"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    className="size-5"
                                >
                                    <path
                                        d="m6 6 12 12M18 6 6 18"
                                        stroke="currentColor"
                                        strokeLinecap="round"
                                        strokeWidth="1.8"
                                    />
                                </svg>
                            </button>
                        </header>
                        {children}
                    </motion.section>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body,
    );
}
