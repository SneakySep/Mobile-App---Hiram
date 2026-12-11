import { printHtml, saveTextFile } from '@/lib/fileExport';

interface FakeAnchor {
  href: string;
  download: string;
  rel: string;
  click: jest.Mock;
  remove: jest.Mock;
}

interface FakeFrame {
  style: Record<string, string>;
  srcdoc: string;
  onload: (() => void) | null;
  setAttribute: jest.Mock;
  contentWindow: { focus: jest.Mock; print: jest.Mock; addEventListener: jest.Mock };
  remove: jest.Mock;
}

interface FakeDocument {
  body: { appendChild: jest.Mock };
  createElement: jest.Mock;
}

const globals = globalThis as unknown as { document?: FakeDocument };
const originalDocument = globals.document;

const url = URL as unknown as {
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (value: string) => void;
};
const originalCreateObjectURL = url.createObjectURL;
const originalRevokeObjectURL = url.revokeObjectURL;

function installDocument(): { anchor: FakeAnchor; frame: FakeFrame; document: FakeDocument } {
  const anchor: FakeAnchor = {
    href: '',
    download: '',
    rel: '',
    click: jest.fn(),
    remove: jest.fn(),
  };
  const frame: FakeFrame = {
    style: {},
    srcdoc: '',
    onload: null,
    setAttribute: jest.fn(),
    contentWindow: { focus: jest.fn(), print: jest.fn(), addEventListener: jest.fn() },
    remove: jest.fn(),
  };
  const document: FakeDocument = {
    body: { appendChild: jest.fn() },
    createElement: jest.fn((tag: string) => (tag === 'a' ? anchor : frame)),
  };
  globals.document = document;
  return { anchor, frame, document };
}

beforeEach(() => {
  jest.useFakeTimers();
  url.createObjectURL = jest.fn(() => 'blob:mock');
  url.revokeObjectURL = jest.fn();
});

afterEach(() => {
  jest.useRealTimers();
});

afterAll(() => {
  globals.document = originalDocument;
  url.createObjectURL = originalCreateObjectURL;
  url.revokeObjectURL = originalRevokeObjectURL;
});

describe('saveTextFile on the web', () => {
  it('downloads a Blob and releases the object URL afterwards', async () => {
    const { anchor, document } = installDocument();

    await saveTextFile({ name: 'ledger.csv', mimeType: 'text/csv', text: 'a,b\r\n' });

    expect(document.createElement).toHaveBeenCalledWith('a');
    expect(url.createObjectURL).toHaveBeenCalledTimes(1);
    expect(anchor.download).toBe('ledger.csv');
    expect(anchor.href).toBe('blob:mock');
    expect(anchor.rel).toBe('noopener');
    expect(anchor.click).toHaveBeenCalledTimes(1);
    expect(anchor.remove).toHaveBeenCalledTimes(1);
    expect(document.body.appendChild).toHaveBeenCalledWith(anchor);

    expect(url.revokeObjectURL).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1000);
    expect(url.revokeObjectURL).toHaveBeenCalledWith('blob:mock');
  });

  it('refuses to invent a download outside a browser', async () => {
    globals.document = undefined;
    await expect(
      saveTextFile({ name: 'ledger.csv', mimeType: 'text/csv', text: '' }),
    ).rejects.toThrow('File downloads are only available in the browser.');
  });
});

describe('printHtml on the web', () => {
  it('prints an isolated iframe document', async () => {
    const { frame, document } = installDocument();

    const printing = printHtml('<h1>Statement</h1>');
    frame.onload?.();
    await printing;

    expect(document.createElement).toHaveBeenCalledWith('iframe');
    expect(frame.setAttribute).toHaveBeenCalledWith('aria-hidden', 'true');
    expect(frame.srcdoc).toBe('<h1>Statement</h1>');
    expect(document.body.appendChild).toHaveBeenCalledWith(frame);
    expect(frame.contentWindow.focus).toHaveBeenCalledTimes(1);
    expect(frame.contentWindow.print).toHaveBeenCalledTimes(1);
    expect(frame.contentWindow.addEventListener).toHaveBeenCalledWith(
      'afterprint',
      expect.any(Function),
      { once: true },
    );

    // The fallback timer cleans up even if the browser never fires afterprint.
    jest.advanceTimersByTime(30_000);
    expect(frame.remove).toHaveBeenCalledTimes(1);
  });

  it('removes the iframe after the print dialog closes', async () => {
    const { frame } = installDocument();

    const printing = printHtml('<h1>Statement</h1>');
    jest.advanceTimersByTime(500);
    await printing;

    const afterPrint = frame.contentWindow.addEventListener.mock.calls.find(
      ([event]) => event === 'afterprint',
    )?.[1] as (() => void) | undefined;
    expect(afterPrint).toBeDefined();

    afterPrint?.();
    jest.advanceTimersByTime(1000);
    expect(frame.remove).toHaveBeenCalledTimes(1);
  });

  it('fails cleanly when the browser withholds the print window', async () => {
    const { frame } = installDocument();
    frame.contentWindow = null as unknown as FakeFrame['contentWindow'];

    const printing = printHtml('<h1>Statement</h1>');
    jest.advanceTimersByTime(500);
    await expect(printing).rejects.toThrow('Could not open the print preview.');
    expect(frame.remove).toHaveBeenCalledTimes(1);
  });

  it('refuses to print outside a browser', async () => {
    globals.document = undefined;
    await expect(printHtml('<h1>Statement</h1>')).rejects.toThrow(
      'Printing is only available in the browser.',
    );
  });
});