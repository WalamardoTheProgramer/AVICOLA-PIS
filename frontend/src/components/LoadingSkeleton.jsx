export function SkeletonBlock({ className = "" }) {
    return (
        <div
            aria-hidden="true"
            className={`animate-pulse rounded-lg bg-slate-200 ${className}`}
        />
    );
}

export function SkeletonStatus({ label, className = "", children }) {
    return (
        <div role="status" aria-label={label} className={className}>
            {children}
        </div>
    );
}

export function RetryButton({ onClick }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-300 bg-white px-3 py-2 text-sm font-semibold text-red-800 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
        >
            Reintentar
        </button>
    );
}
