import { render, screen } from "@testing-library/react";
import { AppThemeProvider } from "@/shared/ui/theme/AppThemeProvider";
import { AppShell } from "@/app/AppShell";

describe("App shell", () => {
  it("renders title and description", () => {
    render(
      <AppThemeProvider>
        <AppShell title="Shell Title" description="Shell description text" />
      </AppThemeProvider>,
    );

    expect(screen.getByRole("heading", { name: "Shell Title" })).toBeVisible();
    expect(screen.getByText("Shell description text")).toBeVisible();
  });
});
