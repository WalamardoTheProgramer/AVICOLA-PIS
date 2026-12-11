import RecordSectionTabs from "./RecordSectionTabs.jsx";
import { RetryButton } from "./LoadingSkeleton.jsx";

export default function DailyRecordNotices({
    lotsError,
    refreshLots,
    lotStorageError,
    draftStorageError,
    draftNotice,
}) {
    return (
        <>
            <RecordSectionTabs />
            {lotsError && (
                <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                    <span>No se pudieron cargar los lotes: {lotsError}</span>
                    <RetryButton
                        onClick={() => refreshLots().catch(() => {})}
                    />
                </div>
            )}
            {lotStorageError && (
                <p
                    role="alert"
                    className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                    {lotStorageError}
                </p>
            )}
            {draftStorageError && (
                <p
                    role="alert"
                    className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                    {draftStorageError}
                </p>
            )}
            {draftNotice && (
                <p
                    role="status"
                    className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700"
                >
                    {draftNotice}
                </p>
            )}
        </>
    );
}
