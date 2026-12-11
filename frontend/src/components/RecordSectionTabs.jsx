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
            className="grid w-full max-w-xl grid-cols-3 gap-1"
        >
            {sections.map(({ to, label, shortLabel }) => (
                <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                        `flex min-h-10 min-w-0 items-center justify-center whitespace-nowrap rounded-xl px-2 py-2 text-center text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive sm:px-3 sm:text-sm ${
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
