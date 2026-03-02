"use client";

import { useState } from "react";
import {
  Anchor,
  Avatar,
  Button,
  Popover,
  Stack,
  UnstyledButton,
} from "@mantine/core";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuth } from "./auth-context";

export function AuthHeaderActions() {
  const t = useTranslations("AuthHeader");
  const auth = useOptionalAuth();
  const [menuOpened, setMenuOpened] = useState(false);

  if (!auth || auth.loading) {
    return (
      <Anchor component={Link} href="/auth/login">
        {t("login")}
      </Anchor>
    );
  }

  if (!auth.user) {
    return (
      <Anchor component={Link} href="/auth/login">
        {t("login")}
      </Anchor>
    );
  }

  const initial = auth.user.displayName.slice(0, 1).toUpperCase();

  return (
    <Popover
      shadow="md"
      position="bottom-end"
      opened={menuOpened}
      onChange={setMenuOpened}
      keepMounted
      withinPortal={false}
    >
      <Popover.Target>
        <UnstyledButton
          aria-label={t("openUserMenu")}
          onClick={() => {
            setMenuOpened((prev) => !prev);
          }}
        >
          <Avatar radius="xl" color="gray" size="sm">
            {initial}
          </Avatar>
        </UnstyledButton>
      </Popover.Target>

      <Popover.Dropdown>
        <Stack gap="xs">
          <Anchor
            component={Link}
            href="/profile"
            onClick={() => {
              setMenuOpened(false);
            }}
          >
            {t("viewProfile")}
          </Anchor>
          <Anchor
            component={Link}
            href="/profile/edit"
            onClick={() => {
              setMenuOpened(false);
            }}
          >
            {t("editProfile")}
          </Anchor>
          <Button
            variant="subtle"
            size="xs"
            onClick={() => {
              setMenuOpened(false);
              void auth.logout();
            }}
          >
            {t("logout")}
          </Button>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
