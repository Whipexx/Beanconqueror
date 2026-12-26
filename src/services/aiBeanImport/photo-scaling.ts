const MAX_EDGE_PIXELS = 2048;

/**
 * Prepare a photo for the upload: at most 2048 px on the longer edge, so that
 * small print stays readable, and always a JPEG, which is what the request
 * declares. Re-encoding also removes the location and other EXIF data.
 *
 * @param base64 Raw base64 string (no data URL prefix)
 * @returns JPEG as raw base64 string (no data URL prefix)
 */
export async function scalePhoto(base64: string): Promise<string> {
  const img = new Image();
  img.src = 'data:image/jpeg;base64,' + base64;
  await img.decode();

  const scale = Math.min(1, MAX_EDGE_PIXELS / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
}
