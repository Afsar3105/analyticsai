
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/supabase-client";
import styles from "./WorkspaceSidebar.module.css";

interface WorkspaceSidebarProps {
  activePage?: "analyst" | "data-sources" | "reports" | "none";
}

export default function WorkspaceSidebar({
  activePage = "none",
}: WorkspaceSidebarProps) {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let active = true;

    function updateUser(
      user: {
        email?: string;
        user_metadata?: { full_name?: string };
      } | null
    ) {
      if (!active) return;

      if (user) {
        const fullName = user.user_metadata?.full_name;

        setUserName(
          typeof fullName === "string" && fullName.trim()
            ? fullName.trim()
            : user.email?.split("@")[0] ?? "User"
        );

        setUserEmail(user.email ?? "");
        setLoggedIn(true);
      } else {
        setUserName("");
        setUserEmail("");
        setLoggedIn(false);
        setProfileMenuOpen(false);
      }

      setLoading(false);
    }

    async function loadUser() {
      const { data, error } = await supabase.auth.getUser();

      if (!active) return;

      updateUser(!error ? data.user : null);
    }

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        updateUser(session?.user ?? null);
      }

      if (event === "SIGNED_OUT") {
        updateUser(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleLogout() {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout failed:", error.message);
      return;
    }

    setProfileMenuOpen(false);
    router.replace("/");
    router.refresh();
  }

  const initials = userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <aside className={styles.sidebar}>
      <Link href="/" className={styles.brand}>
        <span className={styles.brandIcon}>✦</span>
        <span>AnalyticsAI</span>
      </Link>

      <div className={styles.sidebarSection}>
        <span className={styles.sidebarLabel}>WORKSPACE</span>

        <nav className={styles.navigation}>
          <Link
            href="/data-sources"
            className={`${styles.navItem} ${
              activePage === "data-sources" ? styles.navActive : ""
            }`}
          >
            <span>▤</span>
            Data sources
          </Link>

          <Link
            href="/analyst"
            className={`${styles.navItem} ${
              activePage === "analyst" ? styles.navActive : ""
            }`}
          >
            <span>◈</span>
            Analyse your data
          </Link>

          <Link
            href="/reports"
            className={`${styles.navItem} ${
              activePage === "reports" ? styles.navActive : ""
            }`}
          >
            <span>▥</span>
            Reports
          </Link>
        </nav>
      </div>

      <div className={styles.sidebarBottom}>
        {!loading && loggedIn ? (
          <div className={styles.profileWrapper}>
            <button
              type="button"
              className={styles.profileButton}
              onClick={() => setProfileMenuOpen((current) => !current)}
              aria-expanded={profileMenuOpen}
              aria-haspopup="menu"
            >
              <span className={styles.guestIcon}>{initials || "U"}</span>

              <span className={styles.profileInfo}>
                <strong>{userName}</strong>
                <span>{userEmail}</span>
              </span>

              <span className={styles.profileChevron}>
                {profileMenuOpen ? "⌃" : "⌄"}
              </span>
            </button>

            {profileMenuOpen && (
              <>
                <button
                  type="button"
                  className={styles.profileDismiss}
                  aria-label="Close profile menu"
                  onClick={() => setProfileMenuOpen(false)}
                />

                <div className={styles.profileMenu} role="menu">
                  <div className={styles.profileMenuHeader}>
                    <strong>{userName}</strong>
                    <span>{userEmail}</span>
                  </div>

                  <div className={styles.profileMenuDivider} />

                  <button
                    type="button"
                    className={styles.logoutMenuItem}
                    role="menuitem"
                    onClick={handleLogout}
                  >
                    <span>↪</span>
                    Log out
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className={styles.guestCard}>
            <span className={styles.guestIcon}>G</span>
            <div>
              <strong>Guest workspace</strong>
              <p>Your work is not saved yet.</p>
            </div>
          </div>
        )}

        {!loading && loggedIn ? null : (
          <Link href="/login" className={styles.signInButton}>
            Sign in to save work →
          </Link>
        )}

        <Link href="/" className={styles.backLink}>
          ← Back to website
        </Link>
      </div>
    </aside>
  );
}
