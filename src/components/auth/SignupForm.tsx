
"use client";

import { useState } from "react";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/lib/supabase/supabase-client";
import styles from "./SignupForm.module.css";

export default function SignupForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSignup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setErrorMessage("");
    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      if (error) {
        throw error;
      }

      // Signup should create a session because email confirmation
      // is disabled. Clear it so the user can log in manually.
      if (!data.session) {
        throw new Error(
          "Account creation did not start a session. Please check that email confirmation is disabled in Supabase."
        );
      }

      const { error: signOutError } = await supabase.auth.signOut({
        scope: "local",
      });

      if (signOutError) {
        throw signOutError;
      }

      setSuccess(true);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className={styles.successContainer}>
        <div className={styles.successIcon}>✓</div>

        <h1>Account created!</h1>

        <p>
          Your AnalyticsAI account has been created successfully.
          You can now log in and start analyzing your data.
        </p>

        <Link href="/login" className={styles.primaryButton}>
          Continue to Login
        </Link>

        <Link href="/" className={styles.backLink}>
          Back to home
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.signupContainer}>
      <div className={styles.heading}>
        <span className={styles.eyebrow}>GET STARTED</span>
        <h1>Create your account</h1>
        <p>
          Turn your business data into clear answers with AnalyticsAI.
        </p>
      </div>

      <form onSubmit={handleSignup} className={styles.form}>
        <div className={styles.field}>
          <label htmlFor="fullName">Full name</label>
          <input
            id="fullName"
            type="text"
            placeholder="Enter your full name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            autoComplete="name"
            required
            minLength={2}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            placeholder="Create a password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
          <span className={styles.helperText}>
            Use at least 8 characters.
          </span>
        </div>

        {errorMessage && (
          <div className={styles.errorMessage} role="alert">
            {errorMessage}
          </div>
        )}

        <button
          type="submit"
          className={styles.primaryButton}
          disabled={loading}
        >
          {loading ? "Creating account..." : "Create Account"}
        </button>
      </form>

      <div className={styles.footer}>
        Already have an account?{" "}
        <Link href="/login">Log in</Link>
      </div>

      <Link href="/" className={styles.backLink}>
        ← Back to home
      </Link>
    </div>
  );
}
