/**
 * Shrink a user photo in the browser before upload: max 1600px on the long
 * edge, JPEG output. This keeps uploads well under the API's 4 MB limit and
 * strips camera metadata (including location) instead of sending phone
 * originals straight to a third party. Falls back to the original file if
 * anything goes wrong, so a browser quirk never blocks a try-on.
 */
export async function shrinkImage(file: File, maxPx = 1600): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxPx / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.type === "image/jpeg" && file.size <= 4 * 1024 * 1024) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

/**
 * Persistent JPEG data URL for a photo (resized via shrinkImage first, so
 * it stays lightweight enough for localStorage/sessionStorage). Use this —
 * never a blob: object URL — for anything saved beyond the current view,
 * since blob URLs die on revoke, navigation, or reload.
 */
export async function fileToDataUrl(file: File, maxPx = 900): Promise<string> {
  const shrunk = await shrinkImage(file, maxPx);
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Could not read photo"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(shrunk);
  });
}
