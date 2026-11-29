import mermaid from 'mermaid';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { downloadDataUrl, downloadTextFile } from '../../../core/exportUtils';
import {
  buildMermaidConfig,
  detectMermaidDiagramType,
  exportMermaidSvgString,
  exportMermaidSvgToPng,
  parseMermaidError,
  renderMermaidDiagram,
  sanitizeMermaidSvg,
} from '../renderer';

vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), render: vi.fn() } }));
vi.mock('../../../core/exportUtils', () => ({ downloadDataUrl: vi.fn(), downloadTextFile: vi.fn() }));

const svgNamespace = 'http://www.w3.org/2000/svg';
const diagramSvg = '<svg viewBox="-10, 2, 240, 120" width="100%"><path d="M0 0" /></svg>';
const light = { theme: 'light', look: 'classic' } as const;
const dark = { theme: 'dark', look: 'handDrawn' } as const;
const render = vi.mocked(mermaid.render);

beforeEach(() => {
  render.mockReset();
  vi.mocked(mermaid.initialize).mockReset();
  vi.mocked(downloadDataUrl).mockReset();
  vi.mocked(downloadTextFile).mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('detectMermaidDiagramType', () => {
  it.each([
    ['flowchart LR\nA --> B', 'flowchart'],
    ['graph TD', 'flowchart'],
    ['sequenceDiagram', 'sequence'],
    ['erDiagram', 'er'],
    ['stateDiagram-v2', 'state'],
    ['stateDiagram', 'state'],
    ['classDiagram', 'class'],
    ['gantt', 'gantt'],
    ['pie showData', 'pie'],
    ['mindmap', 'mindmap'],
    ['timeline', 'timeline'],
    ['gitGraph', 'gitGraph'],
    ['C4Container', 'c4'],
    ['\n  %% comment\r\n\n  graph TD', 'flowchart'],
    ['\n---\r\ntitle: Request flow\r\nconfig:\r\n  look: handDrawn\r\n---\r\n%% comment\r\nsequenceDiagram', 'sequence'],
    ['%%{init: {\n  "theme": "dark"\n}}%%\nflowchart LR', 'flowchart'],
    ['graphing', 'mermaid'],
    ['---\ntitle: Missing delimiter\nflowchart TD', 'mermaid'],
    [' ', 'mermaid'],
  ])('identifies %j as %s', (code, type) => {
    expect(detectMermaidDiagramType(code)).toBe(type);
  });
});

describe('parseMermaidError', () => {
  it('extracts a Jison line and removes the source excerpt', () => {
    expect(parseMermaidError(new Error("Parse error on line 4:\n...A -->\n--------^\nExpecting 'NODE', got 'EOF'")))
      .toEqual({ message: "Expecting 'NODE', got 'EOF'", line: 4 });
  });

  it('extracts a lexical line and retains the useful description', () => {
    expect(parseMermaidError('Lexical error on line 2. Unrecognized text.\n...C\n---^'))
      .toEqual({ message: 'Unrecognized text.', line: 2 });
  });

  it('uses structured coordinates and converts the zero-based Jison column', () => {
    expect(parseMermaidError({
      str: 'Parse error on line 7: Expected a label.',
      hash: { loc: { first_line: 7, first_column: 0, last_line: 7, last_column: 1 } },
    })).toEqual({ message: 'Expected a label.', line: 7, column: 1 });
  });

  it('reads coordinates attached to an Error object', () => {
    const error = Object.assign(new Error('Unexpected token'), { hash: { loc: { first_line: 3, first_column: 6 } } });
    expect(parseMermaidError(error)).toEqual({ message: 'Unexpected token', line: 3, column: 7 });
  });

  it('preserves generic messages and supplies a fallback for unknown errors', () => {
    expect(parseMermaidError(new Error('Invalid diagram'))).toEqual({ message: 'Invalid diagram' });
    expect(parseMermaidError('  Unexpected end of input  ')).toEqual({ message: 'Unexpected end of input' });
    expect(parseMermaidError({ reason: 42 })).toEqual({ message: 'Unable to render Mermaid diagram.' });
  });
});

describe('sanitizeMermaidSvg', () => {
  it('removes active content and preserves styles, labels, markers, paths, and safe links', () => {
    const sanitized = sanitizeMermaidSvg(`<svg ONCLICK="ignored()">
      <script>ignored()</script><style>#node > path { fill: red; }</style>
      <defs><marker id="end"><path d="M0 0" /></marker></defs>
      <g id="node"><foreignObject><div onerror="ignored()">A&nbsp;label</div></foreignObject>
      <a id="bad-href" href="JaVa&#x09;ScRiPt:ignored()">bad</a>
      <a id="bad-xlink" xlink:href="javascript:ignored()">bad</a>
      <a id="good" href="https://example.com/path">ok</a>
      <use xlink:href="#end" /></g></svg>`);
    const root = new DOMParser().parseFromString(sanitized, 'image/svg+xml').documentElement;

    expect(root.namespaceURI).toBe(svgNamespace);
    expect(root.getAttribute('xmlns')).toBe(svgNamespace);
    expect(root.querySelector('script')).toBeNull();
    expect(root.hasAttribute('onclick')).toBe(false);
    expect(root.querySelector('foreignObject div')?.textContent).toBe('A\u00a0label');
    expect(root.querySelector('foreignObject div')?.hasAttribute('onerror')).toBe(false);
    expect(root.querySelector('style')?.textContent).toBe('#node > path { fill: red; }');
    expect(root.querySelector('defs marker path')?.getAttribute('d')).toBe('M0 0');
    expect(root.querySelector('#bad-href')?.hasAttribute('href')).toBe(false);
    expect(root.querySelector('#bad-xlink')?.hasAttribute('xlink:href')).toBe(false);
    expect(root.querySelector('#good')?.getAttribute('href')).toBe('https://example.com/path');
    expect(root.querySelector('use')?.getAttributeNS('http://www.w3.org/1999/xlink', 'href')).toBe('#end');
  });
});

describe('buildMermaidConfig', () => {
  it.each([[light, 'default'], [dark, 'dark']] as const)('configures %j', (options, theme) => {
    expect(buildMermaidConfig(options)).toMatchObject({
      theme,
      look: options.look,
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      fontFamily: expect.stringContaining('sans-serif'),
      themeVariables: { primaryColor: expect.stringMatching(/^#[0-9a-f]{6}$/i) },
    });
  });
});

describe('renderMermaidDiagram', () => {
  it('rejects blank input without initializing Mermaid', async () => {
    await expect(renderMermaidDiagram(' \n\t ', light)).resolves.toEqual({
      ok: false, error: { message: 'Enter Mermaid diagram syntax to render a preview.' },
    });
    expect(mermaid.initialize).not.toHaveBeenCalled();
    expect(render).not.toHaveBeenCalled();
  });

  it('renders trimmed source, sanitizes SVG, and passes through Mermaid bindings', async () => {
    const bindFunctions = vi.fn();
    render.mockResolvedValue({ svg: '<svg><script>ignored()</script><path /></svg>', diagramType: 'flowchart-v2', bindFunctions });

    const result = await renderMermaidDiagram('  graph TD\nA --> B  ', { ...dark, idPrefix: 'preview' });

    expect(mermaid.initialize).toHaveBeenCalledWith(buildMermaidConfig(dark));
    expect(render).toHaveBeenCalledWith(expect.stringMatching(/^preview-\d+$/), 'graph TD\nA --> B');
    expect(result).toEqual({ ok: true, svg: expect.stringContaining(`xmlns="${svgNamespace}"`), diagramType: 'flowchart', bindFunctions });
    if (result.ok) {
      expect(result.svg).not.toContain('<script>');
      expect(result.svg).toContain('<path');
    }
  });

  it('uses distinct DOM-safe IDs and keeps overlapping renders on their own configuration', async () => {
    const themes: unknown[] = [];
    const prefix = '0 demo/#';
    let release!: () => void;
    let started!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    const firstStarted = new Promise<void>((resolve) => { started = resolve; });
    const svgResult = { svg: diagramSvg, diagramType: 'flowchart-v2' };
    render.mockImplementationOnce(async () => {
      started();
      await pending;
      themes.push(vi.mocked(mermaid.initialize).mock.lastCall?.[0]?.theme);
      return svgResult;
    }).mockImplementationOnce(async () => {
      themes.push(vi.mocked(mermaid.initialize).mock.lastCall?.[0]?.theme);
      return svgResult;
    });

    const first = renderMermaidDiagram('graph TD', { ...light, idPrefix: prefix });
    const second = renderMermaidDiagram('graph LR', { ...dark, idPrefix: prefix });
    await firstStarted;
    release();
    await Promise.all([first, second]);

    const ids = render.mock.calls.map(([id]) => id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    ids.forEach((id) => expect(id).toMatch(/^[A-Za-z][A-Za-z0-9_-]*-\d+$/));
    expect(themes).toEqual(['default', 'dark']);
  });

  it('cleans up both possible temporary nodes after a failed render', async () => {
    const unrelated = document.body.appendChild(document.createElement('div'));
    render.mockImplementationOnce(async (id) => {
      document.body.appendChild(document.createElement('div')).id = `d${id}`;
      document.body.appendChild(document.createElement('div')).id = id;
      throw new Error('Parse error on line 2: Expected an arrow.');
    }).mockResolvedValueOnce({ svg: diagramSvg, diagramType: 'flowchart-v2' });

    await expect(renderMermaidDiagram('graph TD\nA - B', light)).resolves.toEqual({
      ok: false, error: { message: 'Expected an arrow.', line: 2 },
    });
    expect(render.mock.calls[0]?.[0]).toMatch(/^archcanvas-mmd-\d+$/);
    expect([...document.body.children]).toEqual([unrelated]);
    await expect(renderMermaidDiagram('graph TD\nA --> B', light)).resolves.toMatchObject({ ok: true });
  });
});

describe('exportMermaidSvgString', () => {
  it('downloads SVG with an explicit namespace and the SVG media type', () => {
    exportMermaidSvgString(diagramSvg, 'service.svg');
    expect(downloadTextFile).toHaveBeenCalledWith(expect.stringContaining(`xmlns="${svgNamespace}"`), 'service.svg', 'image/svg+xml;charset=utf-8');
  });
});

describe('exportMermaidSvgToPng', () => {
  const pngData = 'data:image/png;base64,AAAA';

  function mockRasterization(load = true) {
    const context = { drawImage: vi.fn(), fillRect: vi.fn(), fillStyle: '' };
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(context as unknown as CanvasRenderingContext2D);
    const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(pngData);
    onTestFinished(() => {
      getContext.mockRestore();
      toDataURL.mockRestore();
    });
    const sources: string[] = [];

    vi.stubGlobal('Image', class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      set src(value: string) {
        sources.push(value);
        queueMicrotask(() => load ? this.onload?.() : this.onerror?.());
      }
    });

    return { context, getContext, toDataURL, sources };
  }

  it('uses the viewBox, scales the canvas, fills the background, and downloads a PNG', async () => {
    const { context, toDataURL, sources } = mockRasterization();
    await exportMermaidSvgToPng(diagramSvg, 'service.png', { scale: 3, backgroundColor: '#fff' });

    expect(toDataURL.mock.instances[0]).toMatchObject({ width: 720, height: 360 });
    expect(context.fillStyle).toBe('#fff');
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 720, 360);
    expect(context.drawImage).toHaveBeenCalledWith(expect.any(Image), 0, 0, 720, 360);
    expect(context.fillRect.mock.invocationCallOrder[0]).toBeLessThan(context.drawImage.mock.invocationCallOrder[0]);
    expect(toDataURL).toHaveBeenCalledWith('image/png');
    expect(downloadDataUrl).toHaveBeenCalledWith(pngData, 'service.png');
    const imageSvg = decodeURIComponent(sources[0].split(',')[1]);
    expect(imageSvg).toContain('width="240"');
    expect(imageSvg).toContain('height="120"');
  });

  it.each([
    ['<svg width="320px" height="180"></svg>', 640, 360],
    ['<svg width="100%"></svg>', 2400, 1600],
  ])('provides a default 2× scale for %s', async (svg, width, height) => {
    const { toDataURL, context } = mockRasterization();
    await exportMermaidSvgToPng(svg, 'diagram.png');
    expect(toDataURL.mock.instances[0]).toMatchObject({ width, height });
    expect(context.fillRect).not.toHaveBeenCalled();
  });

  it('rejects with a descriptive error if the canvas context is unavailable', async () => {
    mockRasterization().getContext.mockReturnValue(null);
    await expect(exportMermaidSvgToPng(diagramSvg, 'diagram.png')).rejects.toThrow(/canvas context/i);
    expect(downloadDataUrl).not.toHaveBeenCalled();
  });

  it('rejects with a descriptive error when the SVG image cannot load', async () => {
    mockRasterization(false);
    await expect(exportMermaidSvgToPng(diagramSvg, 'diagram.png')).rejects.toThrow(/load .*SVG image/i);
    expect(downloadDataUrl).not.toHaveBeenCalled();
  });
});
