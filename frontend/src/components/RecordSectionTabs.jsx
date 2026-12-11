import { NavLink } from "react-router-dom";

const sections = [
    { to: "/registro-diario", label: "Diario" },
    { to: "/pesajes", label: "Pesajes" },
    {
        to: "/eventos-sanitarios",
        label: "Eventos sanitarios",
        shortLabel: "Sanidad",
    },
];

export default function RecordSectionTabs() {
    return (
        <nav
            aria-label="Secciones de registros"
            className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2"
        >
            {sections.map(({ to, label, shortLabel }) => (
                <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                        `inline-flex min-h-10 shrink-0 items-center rounded-xl px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive sm:px-4 ${
                            isActive
                                ? "bg-cream text-slate-900"
                                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`
                    }
                >
                    {shortLabel ? (
                        <>
                            <span className="sm:hidden">{shortLabel}</span>
                            <span className="hidden sm:inline">{label}</span>
                        </>
                    ) : (
                        label
                    )}
                </NavLink>
            ))}
        </nav>
    );
}
