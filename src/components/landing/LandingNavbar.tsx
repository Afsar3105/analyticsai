
"use client";

import { useState } from "react";
import LandingAuthControls from "./LandingAuthControls";
import styles from "./LandingNavbar.module.css";

export default function LandingNavbar() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [menuOpen, setMenuOpen] = useState(false);

  function toggleTheme() {
    const newTheme = theme === "dark" ? "light" : "dark";

    setTheme(newTheme);
    document.documentElement.setAttribute("data-theme", newTheme);
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className={styles.navbar}>
      <div className={styles.container}>
        {/* AnalyticsAI Logo */}
        <a
          href="/"
          className={styles.brand}
          onClick={closeMenu}
          aria-label="AnalyticsAI Home"
        >
          <span className={styles.logoIcon}>
            <svg
              width="25"
              height="25"
              viewBox="0 0 25 25"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect
                x="2"
                y="2"
                width="21"
                height="21"
                rx="7"
                stroke="currentColor"
                strokeWidth="1.7"
              />
              <path
                d="M7 16L10.5 12.5L13 14.5L18 8.5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="18" cy="8.5" r="1.5" fill="currentColor" />
            </svg>
          </span>

          <span className={styles.brandText}>
            Analytics<span>AI</span>
          </span>
        </a>

        {/* Desktop Navigation */}
        <nav className={styles.desktopNav}>
          <a href="#features">Features</a>
          <a href="#integrations">Integrations</a>
          <a href="#how-it-works">How it works</a>
        </nav>

        {/* Desktop Actions */}
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.themeButton}
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>

          <LandingAuthControls />
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          className={styles.menuButton}
          onClick={() => setMenuOpen((current) => !current)}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
        >
          {menuOpen ? "✕" : "☰"}
        </button>
      </div>

      {/* Mobile Navigation */}
      <div
        className={`${styles.mobileNav} ${
          menuOpen ? styles.mobileNavOpen : ""
        }`}
      >
        <a href="#features" onClick={closeMenu}>
          Features
        </a>

        <a href="#integrations" onClick={closeMenu}>
          Integrations
        </a>

        <a href="#how-it-works" onClick={closeMenu}>
          How it works
        </a>

        <div className={styles.mobileSignup}>
          <LandingAuthControls />
        </div>

        <button
          type="button"
          className={styles.themeButton}
          onClick={toggleTheme}
        >
          {theme === "dark" ? "☀ Light theme" : "☾ Dark theme"}
        </button>
      </div>
    </header>
  );
}
