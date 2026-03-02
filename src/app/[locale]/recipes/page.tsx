"use client";

import { List } from "@mantine/core";
import { useTranslations } from "next-intl";
import { AppShell } from "../../AppShell";

export default function RecipesPage() {
  const t = useTranslations("RecipesPage");

  return (
    <AppShell
      title={t("title")}
      description={t("description")}
    >
      <List mt="md" spacing="sm" center>
        <List.Item>{t("routeWired")}</List.Item>
        <List.Item>{t("mantineActive")}</List.Item>
      </List>
    </AppShell>
  );
}
