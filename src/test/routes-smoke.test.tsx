import { render, screen } from "@testing-library/react";
import { AppThemeProvider } from "@/shared/ui/theme/AppThemeProvider";
import HomePage from "@/app/[locale]/page";
import RecipesPage from "@/app/[locale]/recipes/page";

describe("Routes smoke", () => {
  it("renders home route", () => {
    render(
      <AppThemeProvider>
        <HomePage />
      </AppThemeProvider>,
    );

    expect(
      screen.getByRole("heading", { name: "Welcome to CookBook" }),
    ).toBeVisible();
  });

  it("renders recipes route", () => {
    render(
      <AppThemeProvider>
        <RecipesPage />
      </AppThemeProvider>,
    );

    expect(screen.getByRole("heading", { name: "Recipes" })).toBeVisible();
  });
});
