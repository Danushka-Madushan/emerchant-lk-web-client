export interface ImgbbUploadResult {
  url: string;
  displayUrl: string;
  thumbUrl: string | null;
  deleteUrl: string | null;
}

interface ImgbbApiResponse {
  success?: boolean;
  status?: number;
  data?: {
    url?: string;
    display_url?: string;
    delete_url?: string;
    thumb?: {
      url?: string;
    };
  };
  error?: {
    message?: string;
    code?: number;
  };
}

export async function uploadImageToImgbb(
  image: Blob,
  filename = "receipt.png"
): Promise<ImgbbUploadResult> {
  const apiKey = process.env.IMGBB_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "IMGBB_API_KEY is not configured in emerchant-lk-web-client/.env.local. Add a free API key from https://api.imgbb.com/ to upload receipt images."
    );
  }

  const body = new FormData();
  body.append("image", image, filename);

  const endpoint = `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: "POST",
    body,
  });

  const payload = (await response.json().catch(() => null)) as ImgbbApiResponse | null;
  if (!response.ok || !payload?.success || !payload.data?.url) {
    const reason =
      payload?.error?.message ??
      `ImgBB upload failed with HTTP ${response.status}`;
    throw new Error(reason);
  }

  return {
    url: payload.data.url,
    displayUrl: payload.data.display_url ?? payload.data.url,
    thumbUrl: payload.data.thumb?.url ?? null,
    deleteUrl: payload.data.delete_url ?? null,
  };
}
