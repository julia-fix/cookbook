import { render, screen } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppThemeProvider } from "@/shared/ui/theme/AppThemeProvider";

const useOptionalAuthMock = vi.fn();

vi.mock("@/modules/auth/auth-context", () => ({
  useOptionalAuth: () => useOptionalAuthMock(),
}));

describe("AuthHeaderActions", () => {
  it("renders fallback login when context is missing", async () => {
    useOptionalAuthMock.mockReturnValueOnce(null);
    const { AuthHeaderActions } = await import("@/modules/auth/AuthHeaderActions");
    render(
      <AppThemeProvider>
        <AuthHeaderActions />
      </AppThemeProvider>,
    );
    expect(screen.getByText("Login")).toBeVisible();
  });

  it("renders loading and anonymous states", async () => {
    const { AuthHeaderActions } = await import("@/modules/auth/AuthHeaderActions");

    useOptionalAuthMock.mockReturnValueOnce({ loading: true });
    const { rerender } = render(
      <AppThemeProvider>
        <AuthHeaderActions />
      </AppThemeProvider>,
    );
    expect(screen.getByText("Login")).toBeVisible();

    useOptionalAuthMock.mockReturnValueOnce({ loading: false, user: null });
    rerender(
      <AppThemeProvider>
        <AuthHeaderActions />
      </AppThemeProvider>,
    );
    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute(
      "href",
      "/auth/login",
    );
  });

  it("renders authenticated state", async () => {
    const logoutMock = vi.fn();
    useOptionalAuthMock.mockReturnValue({
      loading: false,
      user: { displayName: "Alice" },
      logout: logoutMock,
    });

    const { AuthHeaderActions } = await import("@/modules/auth/AuthHeaderActions");
    render(
      <AppThemeProvider>
        <AuthHeaderActions />
      </AppThemeProvider>,
    );
    const menuButton = screen.getByRole("button", { name: "Open user menu" });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    const viewProfileLink = screen.getByText("View profile").closest("a");
    const editProfileLink = screen.getByText("Edit profile").closest("a");
    expect(viewProfileLink).toHaveAttribute("href", "/profile");
    expect(editProfileLink).toHaveAttribute("href", "/profile/edit");
    fireEvent.click(screen.getByText("Logout"));
    expect(logoutMock).toHaveBeenCalledTimes(1);
  });
});
