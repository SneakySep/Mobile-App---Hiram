/**
 * Native file helpers: write the CSV to the app cache, then hand it to the OS
 * share sheet; HTML statements go straight to the native print sheet.
 */

import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { TextFile } from './fileExport';

export type { TextFile } from './fileExport';

export async function saveTextFile(file: TextFile): Promise<void> {
  const directory = FileSystem.cacheDirectory;
  if (!directory) {
    throw new Error('No writable cache directory is available on this device.');
  }

  const uri = `${directory}${file.name}`;
  await FileSystem.writeAsStringAsync(uri, file.text, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }

  await Sharing.shareAsync(uri, {
    mimeType: file.mimeType,
    dialogTitle: 'Export ledger',
  });
}

export async function printHtml(html: string): Promise<void> {
  await Print.printAsync({ html });
}
