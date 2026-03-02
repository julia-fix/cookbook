"use client";

import { useMemo } from "react";
import Image from "next/image";
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  FileButton,
  Group,
  Loader,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import { FiCheckCircle, FiImage, FiStar, FiTrash2, FiUpload } from "react-icons/fi";
import type { ProfileMediaList } from "./profile-media-types";

type ProfileMediaSectionProps = {
  title: string;
  emptyLabel: string;
  uploadLabel: string;
  setMainLabel: string;
  removeLabel: string;
  mainLabel: string;
  loadingLabel: string;
  canManage: boolean;
  loading: boolean;
  busyImageId: string | null;
  media: ProfileMediaList | null;
  onUpload: (file: File | null) => void;
  onSetMain: (imageId: string) => void;
  onDelete: (imageId: string) => void;
  galleryOnlyActions?: boolean;
};

export function ProfileMediaSection({
  title,
  emptyLabel,
  uploadLabel,
  setMainLabel,
  removeLabel,
  mainLabel,
  loadingLabel,
  canManage,
  loading,
  busyImageId,
  media,
  onUpload,
  onSetMain,
  onDelete,
  galleryOnlyActions = false,
}: ProfileMediaSectionProps) {
  const images = useMemo(() => media?.images ?? [], [media?.images]);
  const hasImages = images.length > 0;

  const sortedImages = useMemo(
    () =>
      [...images].sort((a, b) => {
        if (a.imageId === media?.mainImageId) {
          return -1;
        }
        if (b.imageId === media?.mainImageId) {
          return 1;
        }
        return a.createdAt < b.createdAt ? 1 : -1;
      }),
    [images, media?.mainImageId],
  );

  return (
    <Paper
      withBorder
      radius="lg"
      p="md"
      style={{
        background:
          "linear-gradient(160deg, var(--mantine-color-orange-0) 0%, var(--mantine-color-yellow-0) 100%)",
      }}
    >
      <Group justify="space-between" align="center" mb="sm">
        <Group gap="xs">
          <FiImage />
          <Text fw={700}>{title}</Text>
        </Group>
        {canManage ? (
          <FileButton onChange={onUpload} accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,image/avif">
            {(props) => (
              <Button leftSection={<FiUpload />} size="xs" {...props}>
                {uploadLabel}
              </Button>
            )}
          </FileButton>
        ) : null}
      </Group>

      {loading ? (
        <Group gap="xs">
          <Loader size="sm" />
          <Text size="sm">{loadingLabel}</Text>
        </Group>
      ) : null}

      {!loading && !hasImages ? (
        <Text size="sm" c="dimmed">
          {emptyLabel}
        </Text>
      ) : null}

      {galleryOnlyActions ? (
        <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
          {sortedImages.map((image) => {
            const preferredVariant =
              image.variants.find((variant) => variant.variant === "sm") ?? image.variants[0];
            const isMain = media?.mainImageId === image.imageId;
            const isBusy = busyImageId === image.imageId;

            return (
              <Box
                key={image.imageId}
                style={{
                  position: "relative",
                  width: "100%",
                  aspectRatio: "1 / 1",
                  borderRadius: 10,
                  overflow: "hidden",
                }}
              >
                {preferredVariant ? (
                  <Image
                    src={preferredVariant.url}
                    alt={image.imageId}
                    fill
                    sizes="(max-width: 48em) 50vw, 33vw"
                    style={{ objectFit: "cover" }}
                  />
                ) : null}

                <Group
                  gap="xs"
                  style={{
                    position: "absolute",
                    top: 8,
                    right: 8,
                    zIndex: 2,
                  }}
                >
                  {!isMain ? (
                    <Tooltip label={setMainLabel}>
                      <ActionIcon
                        color="orange"
                        variant="filled"
                        onClick={() => {
                          onSetMain(image.imageId);
                        }}
                        loading={isBusy}
                        aria-label={setMainLabel}
                      >
                        <FiStar size={14} />
                      </ActionIcon>
                    </Tooltip>
                  ) : (
                    <Tooltip label={mainLabel}>
                      <ActionIcon color="green" variant="filled" aria-label={mainLabel}>
                        <FiCheckCircle size={14} />
                      </ActionIcon>
                    </Tooltip>
                  )}
                  <Tooltip label={removeLabel}>
                    <ActionIcon
                      color="red"
                      variant="filled"
                      onClick={() => {
                        onDelete(image.imageId);
                      }}
                      loading={isBusy}
                      aria-label={removeLabel}
                    >
                      <FiTrash2 size={14} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
              </Box>
            );
          })}
        </SimpleGrid>
      ) : (
        <Stack gap="sm">
          {sortedImages.map((image) => {
          const preferredVariant =
            image.variants.find((variant) => variant.variant === "sm") ?? image.variants[0];
          const isMain = media?.mainImageId === image.imageId;
          const isBusy = busyImageId === image.imageId;

          return (
            <Paper key={image.imageId} withBorder radius="md" p="sm">
              <Group align="flex-start" wrap="nowrap">
                {preferredVariant ? (
                  <Image
                    src={preferredVariant.url}
                    alt={image.imageId}
                    width={92}
                    height={92}
                    style={{
                      borderRadius: 12,
                      objectFit: "cover",
                      border: "1px solid var(--mantine-color-gray-3)",
                    }}
                  />
                ) : null}

                <Stack gap={6} style={{ flex: 1 }}>
                  {galleryOnlyActions ? null : (
                    <>
                      <Group gap="xs">
                        {isMain ? (
                          <Badge color="orange" leftSection={<FiCheckCircle size={12} />}>
                            {mainLabel}
                          </Badge>
                        ) : null}
                        <Badge variant="light">{image.variants.length} variants</Badge>
                      </Group>

                      <Text size="xs" c="dimmed">
                        {new Date(image.createdAt).toLocaleString()}
                      </Text>
                    </>
                  )}

                  {canManage ? (
                    <Group gap="xs">
                      {!isMain ? (
                        <Tooltip label={setMainLabel}>
                          <ActionIcon
                            color="orange"
                            variant="light"
                            onClick={() => {
                              onSetMain(image.imageId);
                            }}
                            loading={isBusy}
                            aria-label={setMainLabel}
                          >
                            <FiStar size={14} />
                          </ActionIcon>
                        </Tooltip>
                      ) : null}
                      <Tooltip label={removeLabel}>
                        <ActionIcon
                          color="red"
                          variant="light"
                          onClick={() => {
                            onDelete(image.imageId);
                          }}
                          loading={isBusy}
                          aria-label={removeLabel}
                        >
                          <FiTrash2 size={14} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  ) : null}
                </Stack>
              </Group>
            </Paper>
          );
          })}
        </Stack>
      )}
    </Paper>
  );
}
