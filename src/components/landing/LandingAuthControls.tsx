
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/supabase-client";
import styles from "./LandingAuthControls.module.css";

export default function LandingAuthControls() {
  const router = useRouter();

  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let active = true;

    async function loadUser() {
      const { data, error } = await supabase.auth.getUser();

      if (!active) return;

      if (!error && data.user) {
        setLoggedIn(true);
        setUserEmail(data.user.email ?? "");

        const fullName = data.user.user_metadata?.full_name;

        setUserName(
          typeof fullName === "string" && fullName.trim()
            ? fullName.trim()
            : data.user.email?.split("@")[0] ?? "User"
        );
      } else {
        setLoggedIn(false);
        setUserName("");
        setUserEmail("");
      }

      setLoading(false);
    }

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === "SIGNED_IN" && session?.user) {
        const user = session.user;
        const fullName = user.user_metadata?.full_name;

        setLoggedIn(true);
        setUserEmail(user.email ?? "");
        setUserName(
          typeof fullName === "string" && fullName.trim()
            ? fullName.trim()
            : user.email?.split("@")[0] ?? "User"
        );
      }

      if (event === "SIGNED_OUT") {
        setLoggedIn(false);
        setUserName("");
        setUserEmail("");
        setMenuOpen(false);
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

    setMenuOpen(false);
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

  if (loading) {
    return <div className={styles.loadingPlaceholder} />;
  }

  if (!loggedIn) {
    return (
      <div className={styles.guestActions}>
        <Link href="/login" className={styles.loginButton}>
          Log in
        </Link>

        <Link href="/signup" className={styles.signupButton}>
          Sign up
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.profileWrapper}>
      <button
        type="button"
        className={styles.profileButton}
        onClick={() => setMenuOpen((current) => !current)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
      >
        <span className={styles.avatar}>
          {initials || "U"}
        </span>

        <span className={styles.profileText}>
          <span className={styles.profileName}>{userName}</span>
          <span className={styles.profileSubtitle}>My workspace</span>
        </span>

        <span className={styles.chevron}>
          {menuOpen ? "⌃" : "⌄"}
        </span>
      </button>

      {menuOpen && (
        <>
          <button
            type="button"
            className={styles.dismissLayer}
            aria-label="Close profile menu"
            onClick={() => setMenuOpen(false)}
          />

          <div className={styles.profileMenu} role="menu">
            <div className={styles.menuUser}>
              <strong>{userName}</strong>
              <span>{userEmail}</span>
            </div>

            <div className={styles.menuDivider} />

            <Link
              href="/dashboard"
              className={styles.menuItem}
              role="menuitem"
              onClick={() => setMenuOpen(false)}
            >
              <span>▦</span>
              Dashboard
            </Link>

            <button
              type="button"
              className={styles.logoutButton}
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
  );
}
