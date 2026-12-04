import mascotImage from "../assets/images/mascota.png";

export default function MascotNote({ message, className = "" }) {
    return (
        <aside
            aria-label="Consejo de la mascota"
            className={`flex w-fit max-w-48 flex-col items-center ${className}`}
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
                <p className="relative rounded-3xl bg-white px-4 py-2.5 text-center text-xs font-semibold leading-5 text-slate-900 shadow-sm">
                    {message}
                </p>
            </div>
            <div
                aria-hidden="true"
                className="flex h-4 flex-col items-center justify-center gap-0.5"
            >
                <span className="size-1.5 rounded-full bg-white" />
                <span className="size-1 rounded-full bg-white" />
            </div>
            <img
                src={mascotImage}
                alt=""
                aria-hidden="true"
                className="size-14 object-contain sm:size-16"
            />
        </aside>
    );
}
