import { useState } from "react";

const COLLAPSE_THRESHOLD = 320;

export default function ExpandableMessageText({
    text,
    allowAskMore = false,
    onAskMore,
}) {
    const [expanded, setExpanded] = useState(false);
    const content = String(text || "");
    const isLong = content.length > COLLAPSE_THRESHOLD;
    const shown =
        isLong && !expanded
            ? `${content.slice(0, COLLAPSE_THRESHOLD).trimEnd()}…`
            : content;

    return (
        <div>
            <p className="whitespace-pre-wrap wrap-break-word">{shown}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {isLong && (
                    <button
                        type="button"
                        onClick={() => setExpanded((prev) => !prev)}
                        className="text-[11px] font-bold text-[#566545] underline underline-offset-2 hover:text-slate-900"
                    >
                        {expanded ? "Ver menos" : "Ver más"}
                    </button>
                )}
                {allowAskMore && !isLong && onAskMore && (
                    <button
                        type="button"
                        onClick={onAskMore}
                        className="text-[11px] font-semibold text-slate-400 transition hover:text-slate-700"
                    >
                        Ampliar información
                    </button>
                )}
            </div>
        </div>
    );
}
