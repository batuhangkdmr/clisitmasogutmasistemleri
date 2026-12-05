export const galleryVideoMaxMb = 20;

export function galleryVideoFileError(file) {
  if (!file?.size || typeof file.arrayBuffer !== "function" || !/\.(mp4|mov)$/i.test(file.name ?? "")) {
    return "MP4 veya MOV biçiminde bir video seçin.";
  }
  if (file.size > galleryVideoMaxMb * 1024 * 1024) {
    return `Video en fazla ${galleryVideoMaxMb} MB olabilir.`;
  }
  return null;
}
