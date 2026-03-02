import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SiteHeader } from "@/app/SiteHeader";
import { AppThemeProvider } from "@/shared/ui/theme/AppThemeProvider";
import { AuthProvider } from "@/modules/auth/auth-context";

describe("SiteHeader", () => {
  it("toggles mobile menu drawer and handles menu interactions", async () => {
    render(
      <AppThemeProvider>
        <AuthProvider>
          <SiteHeader />
        </AuthProvider>
      </AppThemeProvider>,
    );

    const toggle = screen.getByRole("button", { name: "Toggle main menu" });
    expect(document.body).not.toHaveAttribute("data-scroll-locked");

    const languageButton = screen.getByRole("button", { name: "Language" });
    fireEvent.click(languageButton);
    expect(languageButton).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(toggle);
    expect(document.body).toHaveAttribute("data-scroll-locked", "1");

    fireEvent.click(toggle);

    await waitFor(() => {
      expect(document.body).not.toHaveAttribute("data-scroll-locked");
    });
  });
});
