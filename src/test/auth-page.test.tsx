import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppThemeProvider } from "@/shared/ui/theme/AppThemeProvider";
import { AuthForm } from "@/modules/auth/AuthForm";
import LoginPage from "@/app/[locale]/auth/login/page";
import SignupPage from "@/app/[locale]/auth/signup/page";
import AuthIndexPage from "@/app/[locale]/auth/page";

const { pushMock, redirectMock, loginMock, signupMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  redirectMock: vi.fn(),
  loginMock: vi.fn(),
  signupMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/modules/auth/auth-context", () => ({
  useAuth: () => ({
    login: loginMock,
    signup: signupMock,
  }),
}));

describe("auth pages", () => {
  beforeEach(() => {
    pushMock.mockReset();
    redirectMock.mockReset();
    loginMock.mockReset();
    signupMock.mockReset();
  });

  it("submits login and redirects", async () => {
    loginMock.mockResolvedValueOnce(undefined);
    render(
      <AppThemeProvider>
        <AuthForm mode="login" />
      </AppThemeProvider>,
    );

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "a@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith({
        email: "a@example.com",
        password: "password123",
      });
      expect(pushMock).toHaveBeenCalledWith("/");
    });
  });

  it("prevents double-submit for login while request is pending", async () => {
    let resolveLogin: (() => void) | null = null;
    loginMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveLogin = resolve;
        }),
    );

    render(
      <AppThemeProvider>
        <AuthForm mode="login" />
      </AppThemeProvider>,
    );

    const loginButton = screen.getByRole("button", { name: "Login" });
    fireEvent.click(loginButton);
    fireEvent.click(loginButton);
    expect(loginMock).toHaveBeenCalledTimes(1);

    resolveLogin?.();
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/");
    });
  });

  it("shows signup error when request fails", async () => {
    signupMock.mockRejectedValueOnce(new Error("Signup failed hard."));
    render(
      <AppThemeProvider>
        <AuthForm mode="signup" />
      </AppThemeProvider>,
    );

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "a@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "alice" },
    });
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Alice" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password123" },
    });
    fireEvent.click(screen.getByText("Create account"));

    await waitFor(() => {
      expect(signupMock).toHaveBeenCalled();
      expect(screen.getByText("Signup failed hard.")).toBeVisible();
    });
  });

  it("prevents double-submit for signup while request is pending", async () => {
    let resolveSignup: (() => void) | null = null;
    signupMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveSignup = resolve;
        }),
    );

    render(
      <AppThemeProvider>
        <AuthForm mode="signup" />
      </AppThemeProvider>,
    );

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "a@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "alice" },
    });
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Alice" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password123" },
    });

    const signupButton = screen.getByRole("button", { name: "Create account" });
    fireEvent.click(signupButton);
    fireEvent.click(signupButton);
    expect(signupMock).toHaveBeenCalledTimes(1);

    resolveSignup?.();
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/");
    });
  });

  it("handles login/signup fallback branches", async () => {
    loginMock.mockRejectedValueOnce({ bad: true });
    signupMock.mockResolvedValueOnce(undefined);
    render(
      <AppThemeProvider>
        <AuthForm mode="login" />
      </AppThemeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Login" }));
    await waitFor(() => {
      expect(screen.getByText("Login failed.")).toBeVisible();
    });

    render(
      <AppThemeProvider>
        <AuthForm mode="signup" />
      </AppThemeProvider>,
    );
    fireEvent.change(screen.getAllByLabelText("Email")[1], {
      target: { value: "b@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "bob" },
    });
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Bob" },
    });
    fireEvent.change(screen.getAllByLabelText("Password")[1], {
      target: { value: "password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/");
    });
  });

  it("shows explicit login Error messages", async () => {
    loginMock.mockRejectedValueOnce(new Error("Invalid password"));
    render(
      <AppThemeProvider>
        <AuthForm mode="login" />
      </AppThemeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => {
      expect(screen.getByText("Invalid password")).toBeVisible();
    });
  });

  it("shows signup fallback message for non-Error rejection", async () => {
    signupMock.mockRejectedValueOnce({ bad: true });
    render(
      <AppThemeProvider>
        <AuthForm mode="signup" />
      </AppThemeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(screen.getByText("Signup failed.")).toBeVisible();
    });
  });

  it("renders login and signup route pages", () => {
    render(
      <AppThemeProvider>
        <LoginPage />
      </AppThemeProvider>,
    );
    expect(screen.getByRole("tab", { name: "Login" })).toBeVisible();
    expect(screen.getByRole("tab", { name: "Sign up" })).toBeVisible();

    render(
      <AppThemeProvider>
        <SignupPage />
      </AppThemeProvider>,
    );
    expect(screen.getAllByRole("tab", { name: "Login" })[1]).toBeVisible();
    expect(screen.getAllByRole("tab", { name: "Sign up" })[1]).toBeVisible();
  });

  it("switches route when auth tab changes", () => {
    render(
      <AppThemeProvider>
        <AuthForm mode="login" />
      </AppThemeProvider>,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Sign up" }));
    expect(pushMock).toHaveBeenCalledWith("/auth/signup");
  });

  it("redirects /auth to /auth/login", async () => {
    await AuthIndexPage({ params: Promise.resolve({ locale: "en" }) });
    expect(redirectMock).toHaveBeenCalledWith("/en/auth/login");
  });
});
