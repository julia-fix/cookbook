"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Alert,
  Badge,
  Button,
  Container,
  Divider,
  Group,
  Paper,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { FiGlobe, FiLock, FiUsers, FiUser } from "react-icons/fi";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/modules/auth/auth-context";
import { ProfileMediaSection } from "@/modules/profiles/ProfileMediaSection";
import type { ProfileMediaList } from "@/modules/profiles/profile-media-types";

export default function ProfilePage() {
  const t = useTranslations("ProfilePage");
  const auth = useAuth();
  const [media, setMedia] = useState<ProfileMediaList | null>(null);
  const [mediaLoading, setMediaLoading] = useState(false);

  const visibilityMap: Record<
    "private" | "friends" | "public",
    { label: string; icon: ReactNode; color: string }
  > = {
    private: {
      label: t("visibilityPrivate"),
      icon: <FiLock size={14} />,
      color: "gray",
    },
    friends: {
      label: t("visibilityFriends"),
      icon: <FiUsers size={14} />,
      color: "blue",
    },
    public: {
      label: t("visibilityPublic"),
      icon: <FiGlobe size={14} />,
      color: "green",
    },
  };

  useEffect(() => {
    if (!auth.user) {
      return;
    }

    const loadProfileMedia = async () => {
      setMediaLoading(true);
      try {
        const response = await fetch("/api/profile/media", { method: "GET" });
        if (!response.ok) {
          throw new Error(t("mediaLoadFailed"));
        }
        const payload = (await response.json()) as { media: ProfileMediaList };
        setMedia(payload.media);
      } catch {
        setMedia(null);
      } finally {
        setMediaLoading(false);
      }
    };

    void loadProfileMedia();
  }, [auth.user, t]);

  const currentVisibility = visibilityMap[auth.user?.profileVisibility ?? "public"];

  const stats = useMemo(
    () => [
      { label: t("statsImages"), value: String(media?.images.length ?? 0) },
      {
        label: t("statsMainImage"),
        value: media?.mainImageId ? t("statsSet") : t("statsNotSet"),
      },
      { label: t("statsUsername"), value: auth.user?.username ?? "-" },
    ],
    [auth.user?.username, media?.images.length, media?.mainImageId, t],
  );

  return (
    <Container size="sm" py="xl">
      <Title order={1} mb="xs">
        {t("title")}
      </Title>
      <Text c="dimmed" mb="md">
        {t("viewSubtitle")}
      </Text>
      <Paper
        withBorder
        p="lg"
        radius="lg"
        mb="md"
        style={{
          background:
            "linear-gradient(135deg, var(--mantine-color-yellow-0) 0%, var(--mantine-color-orange-0) 100%)",
        }}
      >
        {!auth.user ? (
          <Alert color="yellow">{t("loginRequired")}</Alert>
        ) : (
          <Stack gap="md">
            <Group justify="space-between" align="flex-start">
              <Stack gap={2}>
                <Group gap="xs">
                  <ThemeIcon radius="xl" variant="light" color="orange">
                    <FiUser size={14} />
                  </ThemeIcon>
                  <Text fw={700} size="xl">
                    {auth.user.displayName}
                  </Text>
                </Group>
                <Text c="dimmed">@{auth.user.username}</Text>
              </Stack>

              <Badge color={currentVisibility.color} leftSection={currentVisibility.icon}>
                {currentVisibility.label}
              </Badge>
            </Group>

            <Divider />

            <Group grow>
              {stats.map((item) => (
                <Paper key={item.label} withBorder radius="md" p="sm">
                  <Text size="xs" c="dimmed">
                    {item.label}
                  </Text>
                  <Text fw={700}>{item.value}</Text>
                </Paper>
              ))}
            </Group>

            <Group>
              <Button component={Link} href="/profile/edit" color="orange">
                {t("editProfile")}
              </Button>
              <Button
                component={Link}
                href="/"
                variant="default"
              >
                {t("backToHome")}
              </Button>
            </Group>
          </Stack>
        )}
      </Paper>

      {auth.user ? (
        <ProfileMediaSection
          title={t("mediaTitle")}
          emptyLabel={t("mediaEmpty")}
          uploadLabel={t("uploadImage")}
          setMainLabel={t("setAsMain")}
          removeLabel={t("deleteImage")}
          mainLabel={t("mainImage")}
          loadingLabel={t("mediaLoading")}
          canManage={false}
          loading={mediaLoading}
          busyImageId={null}
          media={media}
          onUpload={() => {}}
          onSetMain={() => {}}
          onDelete={() => {}}
        />
      ) : null}
    </Container>
  );
}
