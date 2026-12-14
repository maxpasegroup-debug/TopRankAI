import { r2Missing, uploadToR2 } from "./r2";

export function storageStatus() {
  return { configured: r2Missing().length === 0 };
}

export function uploadAvatar(input: {bytes: Uint8Array; contentType: string; extension: string}) {
  return uploadToR2({...input, folder:"avatars"});
}
