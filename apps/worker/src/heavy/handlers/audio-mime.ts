// Telegram video notes and video replies are stored with a video/* content
// type, but carry an ordinary audio track that must be transcribed. The OpenAI
// transcription endpoint accepts mp4 and webm containers whatever the label
// (https://developers.openai.com/api/docs/guides/speech-to-text).
// video/quicktime (.mov) is deliberately absent: it is not a documented format.
export const supportedAudioMimeTypes = [
  "audio/flac",
  "audio/mpeg",
  "audio/mpga",
  "audio/m4a",
  "audio/mp4",
  "audio/x-m4a",
  "audio/wav",
  "audio/webm",
  "audio/ogg",
  "audio/x-wav",
  "audio/mp3",
  "video/mp4",
  "video/webm",
] as const

export function isSupportedAudioContentType(
  contentType: string | null | undefined,
): boolean {
  const normalized = contentType?.split(";")[0]?.trim() ?? ""
  return (supportedAudioMimeTypes as readonly string[]).includes(normalized)
}
