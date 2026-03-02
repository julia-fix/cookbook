export type ProfileMediaList = {
  mainImageId: string | null;
  images: Array<{
    imageId: string;
    createdAt: string;
    variants: Array<{
      id: string;
      variant: "lg" | "sm";
      url: string;
      mimeType: string;
      sizeBytes: number;
      width: number;
      height: number;
    }>;
  }>;
};
