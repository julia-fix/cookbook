"use client";

import { useState } from "react";
import {
  Alert,
  Button,
  Container,
  Group,
  Paper,
  PasswordInput,
  Tabs,
  TextInput,
} from "@mantine/core";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useAuth } from "./auth-context";

type AuthMode = "login" | "signup";

export function AuthForm({ mode }: { mode: AuthMode }) {
  const t = useTranslations("AuthForm");
  const auth = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [signupEmail, setSignupEmail] = useState("");
  const [signupUsername, setSignupUsername] = useState("");
  const [signupDisplayName, setSignupDisplayName] = useState("");
  const [signupPassword, setSignupPassword] = useState("");

  return (
    <Container size="sm" py="xl">
      <Tabs
        mb="md"
        value={mode}
        onChange={(value) => {
          if (isSubmitting) {
            return;
          }
          if (!value || value === mode) {
            return;
          }
          router.push(`/auth/${value}`);
        }}
      >
        <Tabs.List grow>
          <Tabs.Tab value="login">{t("tabLogin")}</Tabs.Tab>
          <Tabs.Tab value="signup">{t("tabSignup")}</Tabs.Tab>
        </Tabs.List>
      </Tabs>
      <Paper withBorder p="md" radius="md">
        {error ? <Alert color="red" mb="md">{error}</Alert> : null}

        {mode === "login" ? (
          <>
            <TextInput
              label={t("email")}
              type="email"
              disabled={isSubmitting}
              value={loginEmail}
              onChange={(event) => {
                setLoginEmail(event.currentTarget.value);
              }}
            />
            <PasswordInput
              label={t("password")}
              mt="sm"
              disabled={isSubmitting}
              value={loginPassword}
              onChange={(event) => {
                setLoginPassword(event.currentTarget.value);
              }}
            />
            <Group mt="md">
              <Button
                loading={isSubmitting}
                disabled={isSubmitting}
                onClick={() => {
                  if (isSubmitting) {
                    return;
                  }
                  setIsSubmitting(true);
                  void auth
                    .login({ email: loginEmail, password: loginPassword })
                    .then(() => {
                      setError(null);
                      router.push("/");
                    })
                    .catch((err: unknown) => {
                      setError(err instanceof Error ? err.message : t("fallbackLoginError"));
                    })
                    .finally(() => {
                      setIsSubmitting(false);
                    });
                }}
              >
                {t("submitLogin")}
              </Button>
            </Group>
          </>
        ) : (
          <>
            <TextInput
              label={t("email")}
              type="email"
              disabled={isSubmitting}
              value={signupEmail}
              onChange={(event) => {
                setSignupEmail(event.currentTarget.value);
              }}
            />
            <TextInput
              label={t("username")}
              mt="sm"
              disabled={isSubmitting}
              value={signupUsername}
              onChange={(event) => {
                setSignupUsername(event.currentTarget.value);
              }}
            />
            <TextInput
              label={t("displayName")}
              mt="sm"
              disabled={isSubmitting}
              value={signupDisplayName}
              onChange={(event) => {
                setSignupDisplayName(event.currentTarget.value);
              }}
            />
            <PasswordInput
              label={t("password")}
              mt="sm"
              disabled={isSubmitting}
              value={signupPassword}
              onChange={(event) => {
                setSignupPassword(event.currentTarget.value);
              }}
            />
            <Group mt="md">
              <Button
                loading={isSubmitting}
                disabled={isSubmitting}
                onClick={() => {
                  if (isSubmitting) {
                    return;
                  }
                  setIsSubmitting(true);
                  void auth
                    .signup({
                      email: signupEmail,
                      username: signupUsername,
                      displayName: signupDisplayName,
                      password: signupPassword,
                    })
                    .then(() => {
                      setError(null);
                      router.push("/");
                    })
                    .catch((err: unknown) => {
                      setError(err instanceof Error ? err.message : t("fallbackSignupError"));
                    })
                    .finally(() => {
                      setIsSubmitting(false);
                    });
                }}
              >
                {t("submitSignup")}
              </Button>
            </Group>
          </>
        )}
      </Paper>
    </Container>
  );
}
