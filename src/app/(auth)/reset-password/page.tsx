
import PasswordResetForm from "@/components/auth/PasswordResetForm";

export const metadata = {
  title: "Reset Password | AnalyticsAI",
  description: "Reset your AnalyticsAI account password.",
};

export default function ResetPasswordPage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "40px 20px",
        background:
          "radial-gradient(ellipse at 15% 10%, rgba(92, 105, 220, 0.16), transparent 40%), radial-gradient(ellipse at 85% 85%, rgba(145, 91, 220, 0.14), transparent 40%), #0A0F1E",
      }}
    >
      <PasswordResetForm />
    </main>
  );
}
