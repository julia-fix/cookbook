import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "@/modules/auth/auth-context";

function AuthHarness() {
  const auth = useAuth();
  return (
    <div>
      <div data-testid="loading">{String(auth.loading)}</div>
      <div data-testid="user">{auth.user?.displayName ?? "none"}</div>
      <button
        onClick={() => {
          void auth.login({ email: "a@example.com", password: "password123" });
        }}
      >
        login
      </button>
      <button
        onClick={() => {
          void auth.signup({
            email: "a@example.com",
            username: "alice",
            displayName: "Alice",
            password: "password123",
          });
        }}
      >
        signup
      </button>
      <button
        onClick={() => {
          void auth.logout();
        }}
      >
        logout
      </button>
      <button
        onClick={() => {
          void auth.updateProfile({
            displayName: "Alice Updated",
            profileVisibility: "friends",
          });
        }}
      >
        update
      </button>
      <button
        onClick={() => {
          void auth.refreshUser();
        }}
      >
        refresh
      </button>
    </div>
  );
}

function ErrorHarness({ onError }: { onError: (message: string) => void }) {
  const auth = useAuth();
  return (
    <div>
      <div data-testid="loading">{String(auth.loading)}</div>
      <button
        onClick={() => {
          void auth.login({ email: "x@example.com", password: "x" }).catch((error) => {
            onError((error as Error).message);
          });
        }}
      >
        fail-login
      </button>
    </div>
  );
}

describe("auth-context", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("throws if useAuth is called outside provider", () => {
    function Bad() {
      useAuth();
      return null;
    }
    expect(() => render(<Bad />)).toThrow("useAuth must be used within AuthProvider");
  });

  it("loads user and updates state on auth actions", async () => {
    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Unauthenticated." }), { status: 401 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ user: { id: "1", displayName: "Alice" } }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ user: { id: "1", displayName: "Alice 2" } }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ user: { id: "1", displayName: "Alice Updated" } }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: {
              id: "1",
              email: "a@example.com",
              username: "alice",
              displayName: "Alice Final",
            },
          }),
          { status: 200 },
        ),
      );

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading").textContent).toBe("false");
    });
    expect(screen.getByTestId("user").textContent).toBe("none");

    fireEvent.click(screen.getByText("login"));
    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("Alice");
    });

    fireEvent.click(screen.getByText("signup"));
    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("Alice 2");
    });

    fireEvent.click(screen.getByText("logout"));
    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("none");
    });

    fireEvent.click(screen.getByText("update"));
    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("Alice Updated");
    });

    fireEvent.click(screen.getByText("refresh"));
    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("Alice Final");
    });

    expect(fetchMock).toHaveBeenCalled();
  });

  it("surfaces fallback errors from failed auth actions", async () => {
    vi.spyOn(global, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Unauthenticated." }), { status: 401 }),
      )
      .mockResolvedValueOnce(new Response("bad", { status: 500 }));

    let errorMessage = "";

    render(
      <AuthProvider>
        <ErrorHarness
          onError={(message) => {
            errorMessage = message;
          }}
        />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading").textContent).toBe("false");
    });

    await act(async () => {
      fireEvent.click(screen.getByText("fail-login"));
    });

    await waitFor(() => {
      expect(errorMessage).toBe("Login failed.");
    });
  });

  it("handles refresh errors and profile-update fallback error", async () => {
    vi.spyOn(global, "fetch")
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(new Response("bad", { status: 500 }));

    let profileError = "";

    function UpdateHarness() {
      const auth = useAuth();
      return (
        <div>
          <div data-testid="loading">{String(auth.loading)}</div>
          <button
            onClick={() => {
              void auth
                .updateProfile({ displayName: "x", profileVisibility: "public" })
                .catch((error) => {
                  profileError = (error as Error).message;
                });
            }}
          >
            fail-update
          </button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <UpdateHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading").textContent).toBe("false");
    });
    await act(async () => {
      fireEvent.click(screen.getByText("fail-update"));
    });
    await waitFor(() => {
      expect(profileError).toBe("Profile update failed.");
    });
  });

  it("uses API error messages for login/signup failures", async () => {
    vi.spyOn(global, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Unauthenticated." }), { status: 401 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Wrong credentials" }), { status: 401 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Signup rejected" }), { status: 400 }),
      );

    let loginError = "";
    let signupError = "";

    function FailureHarness() {
      const auth = useAuth();
      return (
        <div>
          <div data-testid="loading">{String(auth.loading)}</div>
          <button
            onClick={() => {
              void auth.login({ email: "x@example.com", password: "x" }).catch((error) => {
                loginError = (error as Error).message;
              });
            }}
          >
            fail-login-api
          </button>
          <button
            onClick={() => {
              void auth
                .signup({
                  email: "x@example.com",
                  username: "x",
                  displayName: "X",
                  password: "password123",
                })
                .catch((error) => {
                  signupError = (error as Error).message;
                });
            }}
          >
            fail-signup-api
          </button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <FailureHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading").textContent).toBe("false");
    });

    await act(async () => {
      fireEvent.click(screen.getByText("fail-login-api"));
    });
    await waitFor(() => {
      expect(loginError).toBe("Wrong credentials");
    });

    await act(async () => {
      fireEvent.click(screen.getByText("fail-signup-api"));
    });
    await waitFor(() => {
      expect(signupError).toBe("Signup rejected");
    });
  });
});
