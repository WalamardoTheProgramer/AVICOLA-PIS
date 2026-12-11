import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import GlobalErrorBoundary from "./components/GlobalErrorBoundary.jsx";
import "./styles.css";
import "lenis/dist/lenis.css";

createRoot(document.getElementById("root")).render(
    <React.StrictMode>
        <GlobalErrorBoundary>
            <BrowserRouter basename="/app">
                <App />
            </BrowserRouter>
        </GlobalErrorBoundary>
    </React.StrictMode>,
);
