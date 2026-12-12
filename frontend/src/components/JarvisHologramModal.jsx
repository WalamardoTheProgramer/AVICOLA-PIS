import { AnimatePresence, motion } from "motion/react";
import { useJarvis } from "../context/JarvisContext.jsx";
import { JARVIS_THEMES } from "./JarvisChickenAvatar.jsx";

export default function JarvisHologramModal() {
    const { hologram, setHologram, theme } = useJarvis();
    const palette = JARVIS_THEMES[theme] ?? JARVIS_THEMES.gold;

    function close() {
        setHologram((prev) => ({ ...prev, open: false }));
    }

    return (
        <AnimatePresence>
            {hologram.open && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4 backdrop-blur-sm"
                    onClick={close}
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.94, y: 14 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.94, y: 10 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            borderColor: palette.primary,
                            boxShadow: `0 0 40px ${palette.glow}`,
                        }}
                        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 bg-slate-950 text-white"
                    >
                        <header className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
                            <div className="flex items-center gap-2.5">
                                <span
                                    style={{ backgroundColor: palette.primary }}
                                    className="size-2.5 animate-pulse rounded-full"
                                />
                                <h2 className="truncate text-sm font-bold tracking-wide">
                                    {hologram.title || "Proyección Holográfica JARVIS"}
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={close}
                                className="rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
                            >
                                Cerrar
                            </button>
                        </header>

                        <div className="min-h-64 flex-1 overflow-auto p-4">
                            {hologram.imageUrl ? (
                                <div className="flex flex-col items-center gap-3">
                                    <img
                                        src={hologram.imageUrl}
                                        alt={hologram.title}
                                        className="max-h-[65vh] rounded-2xl border border-white/15 object-contain"
                                    />
                                    <a
                                        href={hologram.imageUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
                                    >
                                        Abrir imagen original
                                    </a>
                                </div>
                            ) : hologram.html ? (
                                <iframe
                                    title={hologram.title}
                                    srcDoc={hologram.html}
                                    sandbox="allow-scripts"
                                    className="h-[60vh] w-full rounded-2xl border border-white/10 bg-white"
                                />
                            ) : hologram.url ? (
                                <iframe
                                    title={hologram.title}
                                    src={hologram.url}
                                    className="h-[60vh] w-full rounded-2xl border border-white/10 bg-white"
                                />
                            ) : null}
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
