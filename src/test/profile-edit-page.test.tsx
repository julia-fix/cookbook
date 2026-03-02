import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProfileEditPage from "@/app/[locale]/profile/edit/page";
import { AppThemeProvider } from "@/shared/ui/theme/AppThemeProvider";

const updateProfileMock = vi.fn();

const authState = {
  user: {
    id: "u1",
    email: "a@example.com",
    username: "alice",
    displayName: "Alice",
    profileVisibility: "public" as const,
  },
  updateProfile: updateProfileMock,
  refreshUser: vi.fn(),
};

vi.mock("@/modules/auth/auth-context", () => ({
  useAuth: () => authState,
}));

describe("profile edit page", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    updateProfileMock.mockReset();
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

  it("updates profile successfully", async () => {
    updateProfileMock.mockResolvedValueOnce(undefined);
    render(
      <AppThemeProvider>
        <ProfileEditPage />
      </AppThemeProvider>,
    );

    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Alice Updated" },
    });
    fireEvent.change(screen.getByLabelText("Profile visibility"), {
      target: { value: "friends" },
    });
    fireEvent.click(screen.getByText("Save profile"));

    await waitFor(() => {
      expect(updateProfileMock).toHaveBeenCalledWith({
        displayName: "Alice Updated",
        profileVisibility: "friends",
      });
      expect(screen.getByText("Profile updated.")).toBeVisible();
    });
  });

  it("shows update error", async () => {
    updateProfileMock.mockRejectedValueOnce(new Error("Update failed."));
    render(
      <AppThemeProvider>
        <ProfileEditPage />
      </AppThemeProvider>,
    );
    fireEvent.click(screen.getByText("Save profile"));

    await waitFor(() => {
      expect(screen.getByText("Update failed.")).toBeVisible();
    });
  });

  it("validates bad input", async () => {
    render(
      <AppThemeProvider>
        <ProfileEditPage />
      </AppThemeProvider>,
    );
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByText("Save profile"));
    await waitFor(() => {
      expect(screen.getByText("Please provide valid profile values.")).toBeVisible();
    });
  });

  it("shows unauthenticated message", () => {
    const previous = authState.user;
    authState.user = null as never;
    render(
      <AppThemeProvider>
        <ProfileEditPage />
      </AppThemeProvider>,
    );
    expect(screen.getByText("Please log in first.")).toBeVisible();
    authState.user = previous;
  });
});
