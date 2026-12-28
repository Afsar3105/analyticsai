
import LoginForm from "@/components/auth/LoginForm";

export const metadata = {
  title: "Login | AnalyticsAI",
  description: "Log in to your AnalyticsAI account.",
};

export default function LoginPage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "40px 20px",
        background: "#0A0F1E",
      }}
    >
      <LoginForm />
    </main>
  );
}
