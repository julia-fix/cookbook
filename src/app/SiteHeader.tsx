"use client";

import { useState } from "react";
import {
  Anchor,
  Burger,
  Container,
  Drawer,
  Group,
  Popover,
  Switch,
  Stack,
  Text,
  UnstyledButton,
} from "@mantine/core";
import Image from "next/image";
import { FiMoon, FiSun } from "react-icons/fi";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AuthHeaderActions } from "@/modules/auth/AuthHeaderActions";
import type { AppLocale } from "@/i18n/routing";
import { useAppTheme } from "@/shared/ui/theme/AppThemeProvider";

const LANGUAGE_NAME: Record<AppLocale, string> = {
  en: "English",
  ru: "Русский",
};

export function SiteHeader() {
  const t = useTranslations("Header");
  const locale = useLocale() as AppLocale;
  const { mode, toggleMode } = useAppTheme();
  const [mobileMenuOpened, setMobileMenuOpened] = useState(false);
  const [languageMenuOpened, setLanguageMenuOpened] = useState(false);

  return (
    <>
      <Container h="100%">
        <Group h="100%" justify="space-between">
          <Anchor component={Link} href="/" style={{ textDecoration: "none" }}>
            <Group gap="xs" wrap="nowrap">
              <Image
                src="/images/c_logo_2.png"
                alt={t("brand")}
                width={28}
                height={28}
                priority
              />
              <Text fw={700} visibleFrom="sm">
                {t("brand")}
              </Text>
            </Group>
          </Anchor>

          <Group gap="md">
            <Group gap="md" visibleFrom="sm">
              <Anchor component={Link} href="/">
                {t("home")}
              </Anchor>
              <Anchor component={Link} href="/recipes">
                {t("recipes")}
              </Anchor>
            </Group>
            <Switch
              size="md"
              color="var(--mantine-color-anchor)"
              checked={mode === "dark"}
              onChange={toggleMode}
              aria-label={t("toggleTheme")}
              onLabel={
                <FiSun
                  size={14}
                  color={mode === "dark" ? "var(--mantine-color-white)" : "var(--mantine-color-orange-3)"}
                />
              }
              offLabel={<FiMoon size={14} color="var(--mantine-color-orange-6)" />}
              styles={{
                track: {
                  backgroundColor:
                    mode === "dark"
                      ? "var(--mantine-color-anchor)"
                      : "var(--mantine-color-orange-1)",
                },
                thumb: {
                  backgroundColor:
                    mode === "dark"
                      ? "var(--mantine-color-white)"
                      : "var(--mantine-color-orange-5)",
                },
              }}
            />
            <Popover
              opened={languageMenuOpened}
              onChange={setLanguageMenuOpened}
              position="bottom-end"
              shadow="md"
              withinPortal={false}
            >
              <Popover.Target>
                <UnstyledButton
                  aria-label={t("languageLabel")}
                  onClick={() => {
                    setLanguageMenuOpened((prev) => !prev);
                  }}
                  style={{
                    color: "var(--mantine-color-anchor)",
                    borderRadius: "9999px",
                    padding: "4px 10px",
                    backgroundColor: languageMenuOpened
                      ? mode === "dark"
                        ? "var(--mantine-color-dark-5)"
                        : "var(--mantine-color-orange-0)"
                      : "transparent",
                  }}
                >
                  <Text component="span" size="sm">
                    {LANGUAGE_NAME[locale]}
                  </Text>
                </UnstyledButton>
              </Popover.Target>
              <Popover.Dropdown p="xs">
                <Stack gap="xs">
                  <UnstyledButton
                    component={Link}
                    href="/"
                    locale="en"
                    onClick={() => {
                      setLanguageMenuOpened(false);
                    }}
                    style={{
                      color: "var(--mantine-color-anchor)",
                      borderRadius: "9999px",
                      padding: "6px 10px",
                      backgroundColor:
                        locale === "en"
                          ? mode === "dark"
                            ? "var(--mantine-color-dark-5)"
                            : "var(--mantine-color-orange-0)"
                          : "transparent",
                      textAlign: "left",
                    }}
                  >
                    {LANGUAGE_NAME.en}
                  </UnstyledButton>
                  <UnstyledButton
                    component={Link}
                    href="/"
                    locale="ru"
                    onClick={() => {
                      setLanguageMenuOpened(false);
                    }}
                    style={{
                      color: "var(--mantine-color-anchor)",
                      borderRadius: "9999px",
                      padding: "6px 10px",
                      backgroundColor:
                        locale === "ru"
                          ? mode === "dark"
                            ? "var(--mantine-color-dark-5)"
                            : "var(--mantine-color-orange-0)"
                          : "transparent",
                      textAlign: "left",
                    }}
                  >
                    {LANGUAGE_NAME.ru}
                  </UnstyledButton>
                </Stack>
              </Popover.Dropdown>
            </Popover>
            <AuthHeaderActions />
            <Burger
              hiddenFrom="sm"
              opened={mobileMenuOpened}
              onClick={() => {
                setMobileMenuOpened((prev) => !prev);
              }}
              color="var(--mantine-color-anchor)"
              aria-label={t("toggleMainMenu")}
            />
          </Group>
        </Group>
      </Container>

      <Drawer
        opened={mobileMenuOpened}
        onClose={() => {
          setMobileMenuOpened(false);
        }}
        position="right"
        title={t("mobileMenuTitle")}
        hiddenFrom="sm"
      >
        <Stack>
          <Anchor
            component={Link}
            href="/"
            onClick={() => {
              setMobileMenuOpened(false);
            }}
          >
            {t("home")}
          </Anchor>
          <Anchor
            component={Link}
            href="/recipes"
            onClick={() => {
              setMobileMenuOpened(false);
            }}
          >
            {t("recipes")}
          </Anchor>
        </Stack>
      </Drawer>
    </>
  );
}
