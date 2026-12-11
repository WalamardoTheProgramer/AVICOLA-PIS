import { inputClassName, fieldLabelClassName } from "./PageLayout.jsx";

const alertClasses = {
    error: "border-red-200 bg-red-50 text-red-800",
    info: "border-blue-200 bg-blue-50 text-blue-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
};

const badgeClasses = {
    neutral: "bg-slate-100 text-slate-700",
    success: "bg-emerald-50 text-emerald-800",
    warning: "bg-amber-50 text-amber-900",
    danger: "bg-red-50 text-red-800",
};

export function Alert({ tone = "info", children, className = "" }) {
    return (
        <div
            role={tone === "success" || tone === "info" ? "status" : "alert"}
            className={`rounded-xl border px-4 py-3 text-sm ${alertClasses[tone]} ${className}`}
        >
            {children}
        </div>
    );
}

export function Badge({ tone = "neutral", children, className = "" }) {
    return (
        <span
            className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-semibold ${badgeClasses[tone]} ${className}`}
        >
            {children}
        </span>
    );
}

export function EmptyState({ title, description, action, className = "" }) {
    return (
        <section
            className={`rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center ${className}`}
        >
            <h2 className="font-semibold text-slate-900">{title}</h2>
            {description && (
                <p className="mt-1 text-sm leading-5 text-slate-600">
                    {description}
                </p>
            )}
            {action && <div className="mt-4">{action}</div>}
        </section>
    );
}

export function SelectField({
    label,
    children,
    className = "",
    selectClassName = inputClassName,
    ...props
}) {
    return (
        <label className={`${fieldLabelClassName} ${className}`}>
            {label}
            <select className={selectClassName} {...props}>
                {children}
            </select>
        </label>
    );
}

export { SkeletonBlock as Skeleton } from "./LoadingSkeleton.jsx";
