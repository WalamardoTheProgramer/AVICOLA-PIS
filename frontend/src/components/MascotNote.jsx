import { useJarvis } from "../context/JarvisContext.jsx";
import JarvisChickenAvatar from "./JarvisChickenAvatar.jsx";

export default function MascotNote({ message, className = "" }) {
    const { jarvisState, audioLevel, theme, setWidgetOpen } = useJarvis();

    return (
        <aside
            aria-label="Asistente Pollo JARVIS"
            className={`flex w-fit max-w-52 flex-col items-center ${className}`}
        >
            <div className="relative w-fit">
                <span
                    aria-hidden="true"
                    className="absolute -left-1 top-1/2 size-6 -translate-y-1/2 rounded-full bg-white shadow-sm"
                />
                <span
                    aria-hidden="true"
                    className="absolute -right-1 -top-1 size-6 rounded-full bg-white shadow-sm"
                />
                <button
                    type="button"
                    onClick={() => setWidgetOpen(true)}
                    className="relative rounded-3xl bg-white px-4 py-2.5 text-center text-xs font-semibold leading-5 text-slate-900 shadow-sm transition hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive"
                >
                    {message}
                </button>
            </div>
            <div
                aria-hidden="true"
                className="flex h-4 flex-col items-center justify-center gap-0.5"
            >
                <span className="size-1.5 rounded-full bg-white" />
                <span className="size-1 rounded-full bg-white" />
            </div>
            <JarvisChickenAvatar
                state={jarvisState}
                audioLevel={audioLevel}
                theme={theme}
                size="sm"
                onClick={() => setWidgetOpen(true)}
            />
        </aside>
    );
}
