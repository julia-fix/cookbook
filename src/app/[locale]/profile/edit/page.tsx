"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Container,
  Group,
  NativeSelect,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/modules/auth/auth-context";
import { ProfileMediaSection } from "@/modules/profiles/ProfileMediaSection";
import type { ProfileMediaList } from "@/modules/profiles/profile-media-types";

export default function ProfileEditPage() {
  const t = useTranslations("ProfilePage");
  const auth = useAuth();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [media, setMedia] = useState<ProfileMediaList | null>(null);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [busyImageId, setBusyImageId] = useState<string | null>(null);

  const refreshMedia = useCallback(async (): Promise<void> => {
    setMediaLoading(true);
    try {
      const response = await fetch("/api/profile/media", { method: "GET" });
      const payload = (await response.json()) as
        | { media?: ProfileMediaList; error?: string }
        | null;
      if (!response.ok || !payload?.media) {
        throw new Error(payload?.error ?? t("mediaLoadFailed"));
      }
      setMedia(payload.media);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("mediaLoadFailed"));
    } finally {
      setMediaLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!auth.user) {
      return;
    }
    void refreshMedia();
  }, [auth.user, refreshMedia]);

  const uploadProfileImage = (file: File | null): void => {
    if (!file) {
      return;
    }
    const formData = new FormData();
    formData.append("file", file);

    void fetch("/api/media/profile/upload", {
      method: "POST",
      body: formData,
    })
      .then(async (response) => {
        const payload = (await response.json()) as { error?: string };
        if (!response.ok) {
          throw new Error(payload.error ?? t("mediaUploadFailed"));
        }
        setMessage(t("mediaUploadSuccess"));
        setError(null);
        await refreshMedia();
      })
      .catch((err: unknown) => {
        setMessage(null);
        setError(err instanceof Error ? err.message : t("mediaUploadFailed"));
      });
  };

  const setMainImage = (imageId: string): void => {
    setBusyImageId(imageId);
    void fetch("/api/profile/media/main", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ imageId }),
    })
      .then(async (response) => {
        const payload = (await response.json()) as { error?: string };
        if (!response.ok) {
          throw new Error(payload.error ?? t("mediaSetMainFailed"));
        }
        setMessage(t("mediaSetMainSuccess"));
        setError(null);
        await auth.refreshUser();
        await refreshMedia();
      })
      .catch((err: unknown) => {
        setMessage(null);
        setError(err instanceof Error ? err.message : t("mediaSetMainFailed"));
      })
      .finally(() => {
        setBusyImageId(null);
      });
  };

  const deleteImage = (imageId: string): void => {
    setBusyImageId(imageId);
    void fetch(`/api/profile/media/${imageId}`, {
      method: "DELETE",
    })
      .then(async (response) => {
        const payload = (await response.json()) as { error?: string };
        if (!response.ok) {
          throw new Error(payload.error ?? t("mediaDeleteFailed"));
        }
        setMessage(t("mediaDeleteSuccess"));
        setError(null);
        await auth.refreshUser();
        await refreshMedia();
      })
      .catch((err: unknown) => {
        setMessage(null);
        setError(err instanceof Error ? err.message : t("mediaDeleteFailed"));
      })
      .finally(() => {
        setBusyImageId(null);
      });
  };

  return (
    <Container size="md" py="xl">
      <Title order={1} mb="xs">
        {t("editTitle")}
      </Title>
      <Text c="dimmed" mb="md">
        {t("editSubtitle")}
      </Text>
      <Paper withBorder p="lg" radius="lg" mb="md">
        {!auth.user ? (
          <Alert color="yellow">{t("loginRequired")}</Alert>
        ) : (
          <Stack gap="md">
            <form
              key={`${auth.user.id}:${auth.user.displayName}:${auth.user.profileVisibility ?? "public"}`}
              onSubmit={(event) => {
                event.preventDefault();
                const formData = new FormData(event.currentTarget);
                const displayName = String(formData.get("displayName") ?? "").trim();
                const profileVisibility = String(formData.get("profileVisibility") ?? "");
                const isValidVisibility =
                  profileVisibility === "private" ||
                  profileVisibility === "friends" ||
                  profileVisibility === "public";

                if (!displayName || !isValidVisibility) {
                  setMessage(null);
                  setError(t("invalidValues"));
                  return;
                }

                void auth
                  .updateProfile({
                    displayName,
                    profileVisibility,
                  })
                  .then(() => {
                    setError(null);
                    setMessage(t("profileUpdated"));
                  })
                  .catch((err: unknown) => {
                    setMessage(null);
                    setError(err instanceof Error ? err.message : t("updateFailed"));
                  });
              }}
            >
              {message ? <Alert color="green" mb="md">{message}</Alert> : null}
              {error ? <Alert color="red" mb="md">{error}</Alert> : null}
              <TextInput
                label={t("displayName")}
                name="displayName"
                defaultValue={auth.user.displayName}
              />
              <NativeSelect
                label={t("profileVisibility")}
                mt="sm"
                name="profileVisibility"
                data={[
                  { value: "private", label: t("visibilityPrivate") },
                  { value: "friends", label: t("visibilityFriends") },
                  { value: "public", label: t("visibilityPublic") },
                ]}
                defaultValue={auth.user.profileVisibility ?? "public"}
              />
              <Group mt="md">
                <Button type="submit">{t("saveProfile")}</Button>
                <Button variant="default" component={Link} href="/profile">
                  {t("viewProfileAction")}
                </Button>
              </Group>
            </form>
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
          canManage
          loading={mediaLoading}
          busyImageId={busyImageId}
          media={media}
          onUpload={uploadProfileImage}
          onSetMain={setMainImage}
          onDelete={deleteImage}
          galleryOnlyActions
        />
      ) : null}
    </Container>
  );
}
