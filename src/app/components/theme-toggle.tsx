"use client";

export default function ThemeToggle() {
    function toggle() {
        const root = document.documentElement;
        const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        root.setAttribute("data-theme", next);
        try {
            localStorage.setItem("oju-theme", next);
        } catch { }
    }

    return (
        <button className="tog" type="button" onClick={toggle}>
            <span className="to-light">Light mode</span>
            <span className="to-dark">Dark mode</span>
        </button>
    );
}