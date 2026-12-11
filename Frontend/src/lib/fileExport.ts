/**
 * Web file helpers. Kept behind a platform suffix so the native build can use
 * the filesystem and share sheet without dragging browser globals in.
 */

export interface TextFile {
  name: string;
  mimeType: string;
  text: string;
}

function browserDocument(): Document | null {
  return (globalThis as { document?: Document }).document ?? null;
}

export async function saveTextFile(file: TextFile): Promise<void> {
  const doc = browserDocument();
  if (!doc || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('File downloads are only available in the browser.');
  }

  const blob = new Blob([file.text], { type: `${file.mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = doc.createElement('a');
  anchor.href = url;
  anchor.download = file.name;
  anchor.rel = 'noopener';
  doc.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  // Give the browser a moment to start the download before releasing the URL.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Print an isolated document. A hidden iframe avoids popup blockers and keeps
 * the statement's print styles away from the app screen.
 */
export async function printHtml(html: string): Promise<void> {
  const doc = browserDocument();
  if (!doc) {
    throw new Error('Printing is only available in the browser.');
  }

  const frame = doc.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.position = 'fixed';
  frame.style.right = '0';
  frame.style.bottom = '0';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  frame.style.opacity = '0';
  frame.srcdoc = html;
  doc.body.appendChild(frame);

  await new Promise<void>((resolve) => {
    frame.onload = () => resolve();
    setTimeout(resolve, 500);
  });

  const printWindow = frame.contentWindow;
  if (!printWindow) {
    frame.remove();
    throw new Error('Could not open the print preview.');
  }

  const remove = (): void => {
    setTimeout(() => frame.remove(), 1000);
  };
  printWindow.addEventListener('afterprint', remove, { once: true });
  // Never leave the iframe behind if the browser skips afterprint.
  setTimeout(() => frame.remove(), 30_000);

  printWindow.focus();
  printWindow.print();
}
