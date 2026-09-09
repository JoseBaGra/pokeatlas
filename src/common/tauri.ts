import { save } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';

export async function saveBlobNative(blob: Blob, defaultFilename: string): Promise<void> {
  const path = await save({
    defaultPath: `downloads/${defaultFilename}`,
    filters: [{ name: 'PNG Image', extensions: ['png'] }],
  });

  if (path === null) return; // user cancelled the dialog

  const bytes = new Uint8Array(await blob.arrayBuffer());
  await writeFile(path, bytes);
}

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
