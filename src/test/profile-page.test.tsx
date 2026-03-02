import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProfilePage from "@/app/[locale]/profile/page";
import { AppThemeProvider } from "@/shared/ui/theme/AppThemeProvider";

const authState = {
  user: {
    id: "u1",
    email: "a@example.com",
    username: "alice",
    displayName: "Alice",
    profileVisibility: "public" as const,
  },
};

vi.mock("@/modules/auth/auth-context", () => ({
  useAuth: () => authState,
}));

describe("profile page", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          media: {
            mainImageId: null,
            images: [],
          },
        }),
        { status: 200 },
      ),
    );
  });

  it("renders profile data and edit link", async () => {
    render(
      <AppThemeProvider>
        <ProfilePage />
      </AppThemeProvider>,
    );
    await waitFor(() => {
      expect(screen.getByText("Alice")).toBeVisible();
    });
    expect(screen.getByText("@alice")).toBeVisible();
    expect(screen.getByRole("link", { name: "Edit profile" })).toHaveAttribute(
      "href",
      "/profile/edit",
    );
  });

  it("shows unauthenticated message", () => {
    const previous = authState.user;
    authState.user = null as never;
    render(
      <AppThemeProvider>
        <ProfilePage />
      </AppThemeProvider>,
    );
    expect(screen.getByText("Please log in first.")).toBeVisible();
    authState.user = previous;
  });

  it("defaults visibility label when user visibility is missing", async () => {
    const previous = authState.user;
    authState.user = {
      ...previous,
      profileVisibility: undefined,
    } as never;
    render(
      <AppThemeProvider>
        <ProfilePage />
      </AppThemeProvider>,
    );
    await waitFor(() => {
      expect(screen.getByText("Public")).toBeVisible();
    });
    authState.user = previous;
  });
});
