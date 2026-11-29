import mermaid, { type MermaidConfig } from 'mermaid';
import { downloadDataUrl, downloadTextFile } from '../../core/exportUtils';
import type { ResolvedTheme } from '../../core/types';

export type MermaidLook = 'classic' | 'handDrawn';

export interface MermaidDiagnostic {
  message: string;
  line?: number;
  column?: number;
}

export type MermaidRenderResult =
  | { ok: true; svg: string; diagramType: string; bindFunctions?: (element: Element) => void }
  | { ok: false; error: MermaidDiagnostic };

const svgNamespace = 'http://www.w3.org/2000/svg';
const diagramTypes = new Map([
  ['flowchart', 'flowchart'], ['graph', 'flowchart'], ['sequencediagram', 'sequence'],
  ['erdiagram', 'er'], ['statediagram', 'state'], ['statediagram-v2', 'state'],
  ['classdiagram', 'class'], ['gantt', 'gantt'], ['pie', 'pie'], ['mindmap', 'mindmap'],
  ['timeline', 'timeline'], ['gitgraph', 'gitGraph'], ['c4context', 'c4'],
  ['c4container', 'c4'], ['c4component', 'c4'], ['c4dynamic', 'c4'], ['c4deployment', 'c4'],
]);

export function detectMermaidDiagramType(code: string): string {
  let inFrontmatter = false;
  let inDirective = false;

  for (const sourceLine of code.split(/\r?\n/)) {
    const line = sourceLine.trim();
    if (inDirective || line.startsWith('%%{')) {
      inDirective = !line.includes('}%%');
      continue;
    }
    if (line === '---') {
      inFrontmatter = !inFrontmatter;
      continue;
    }
    if (inFrontmatter || !line || line.startsWith('%%')) continue;

    const keyword = line.match(/^[\w-]+/)?.[0].toLowerCase();
    return (keyword && diagramTypes.get(keyword)) || 'mermaid';
  }

  return 'mermaid';
}

function objectFields(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === 'object' && value !== null) return value as Record<string, unknown>;
}

function nonBlankString(value: unknown): string | undefined {
  return typeof value === 'string' ? value.trim() || undefined : undefined;
}

function coordinate(value: unknown, minimum: number): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum ? value : undefined;
}

export function parseMermaidError(error: unknown): MermaidDiagnostic {
  const fields = objectFields(error);
  const loc = objectFields(objectFields(fields?.hash)?.loc);
  const rawMessage = nonBlankString(fields?.message) ?? nonBlankString(fields?.str)
    ?? nonBlankString(error) ?? 'Unable to render Mermaid diagram.';
  const header = /^(?:Error:\s*)?((?:Parse|Lexical) error) on line (\d+)(?:\s*,?\s*column (\d+))?[.:]?\s*/i.exec(rawMessage);
  let message = rawMessage;

  if (header) {
    const details = rawMessage.slice(header[0].length).split(/\r?\n/);
    const caret = details.findIndex((line) => /^[\s-]*\^\s*$/.test(line));
    // Jison prints a source excerpt immediately above the caret, separate from the diagnostic.
    if (caret >= 0) details.splice(Math.max(0, caret - 1), caret > 0 ? 2 : 1);
    message = details.join('\n').trim() || header[1];
  }

  const line = coordinate(loc?.first_line, 1) ?? coordinate(Number(header?.[2]), 1);
  const jisonColumn = coordinate(loc?.first_column, 0);
  const column = jisonColumn === undefined ? coordinate(Number(header?.[3]), 1) : jisonColumn + 1;
  return { message, ...(line !== undefined && { line }), ...(column !== undefined && { column }) };
}

function parseSvgRoot(svg: string): SVGSVGElement {
  // Mermaid serializes HTML labels as HTML. A detached template keeps them inert
  // and handles named entities and HTML void elements before XML serialization.
  const template = document.createElement('template');
  template.innerHTML = svg;
  const root = template.content.firstElementChild;
  if (!root || root.localName !== 'svg' || root.namespaceURI !== svgNamespace) {
    throw new Error('The Mermaid output does not contain a valid SVG root.');
  }
  return root as SVGSVGElement;
}

function serializeSvg(root: SVGSVGElement): string {
  // XMLSerializer adds the SVG namespace if the source did not declare it.
  return new XMLSerializer().serializeToString(root);
}

export function sanitizeMermaidSvg(svg: string): string {
  const root = parseSvgRoot(svg);
  for (const element of [root, ...root.querySelectorAll('*')]) {
    if (element.localName.toLowerCase() === 'script') {
      element.remove();
      continue;
    }
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.localName.toLowerCase();
      if (/^on[a-z]+$/.test(name)
        || (name === 'href' && /^javascript:/i.test(attribute.value.replace(/[\u0000-\u0020]/g, '')))) {
        element.removeAttributeNode(attribute);
      }
    }
  }
  return serializeSvg(root);
}

export function buildMermaidConfig(options: { theme: ResolvedTheme; look: MermaidLook }): Record<string, unknown> {
  const dark = options.theme === 'dark';
  const text = dark ? '#f1f5f9' : '#0f172a';
  return {
    startOnLoad: false,
    securityLevel: 'strict',
    suppressErrorRendering: true,
    look: options.look,
    theme: dark ? 'dark' : 'default',
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    themeVariables: {
      darkMode: dark,
      background: dark ? '#131620' : '#ffffff',
      primaryColor: dark ? '#1e1f3d' : '#eef2ff',
      primaryBorderColor: dark ? '#818cf8' : '#4f46e5',
      primaryTextColor: text,
      textColor: text,
      lineColor: dark ? '#94a3b8' : '#475569',
    },
  } satisfies MermaidConfig;
}

let renderCounter = 0;
let renderQueue = Promise.resolve();

export async function renderMermaidDiagram(
  code: string,
  options: { theme: ResolvedTheme; look: MermaidLook; idPrefix?: string },
): Promise<MermaidRenderResult> {
  const trimmed = code.trim();
  if (!trimmed) {
    return { ok: false, error: { message: 'Enter Mermaid diagram syntax to render a preview.' } };
  }

  const prefix = (options.idPrefix || 'archcanvas-mmd').replace(/[^a-zA-Z0-9_-]/g, '-');
  const id = `${/^[a-z]/i.test(prefix) ? prefix : `mmd-${prefix}`}-${++renderCounter}`;
  const config = buildMermaidConfig(options);

  // Mermaid's renderer is queued internally, but initialize changes global config immediately.
  const result = renderQueue.then(async (): Promise<MermaidRenderResult> => {
    try {
      mermaid.initialize(config);
      const { svg, bindFunctions } = await mermaid.render(id, trimmed);
      return { ok: true, svg: sanitizeMermaidSvg(svg), diagramType: detectMermaidDiagramType(trimmed), bindFunctions };
    } catch (error) {
      if (typeof document !== 'undefined') {
        document.getElementById(`d${id}`)?.remove();
        document.getElementById(id)?.remove();
      }
      return { ok: false, error: parseMermaidError(error) };
    }
  });
  renderQueue = result.then(() => undefined, () => undefined);
  return result;
}

export function exportMermaidSvgString(svg: string, filename: string): void {
  downloadTextFile(serializeSvg(parseSvgRoot(svg)), filename, 'image/svg+xml;charset=utf-8');
}

function svgDimensions(root: SVGSVGElement): [width: number, height: number] {
  const viewBox = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  if (viewBox?.length === 4 && viewBox.every(Number.isFinite) && viewBox[2] > 0 && viewBox[3] > 0) {
    return [viewBox[2], viewBox[3]];
  }

  const pixels = (attribute: string, fallback: number) => {
    const value = root.getAttribute(attribute)?.trim() ?? '';
    const size = Number(value.replace(/px$/i, ''));
    return Number.isFinite(size) && size > 0 ? size : fallback;
  };
  return [pixels('width', 1200), pixels('height', 800)];
}

export async function exportMermaidSvgToPng(
  svg: string,
  filename: string,
  options?: { backgroundColor?: string; scale?: number },
): Promise<void> {
  const root = parseSvgRoot(svg);
  const [width, height] = svgDimensions(root);
  const scale = options?.scale ?? 2;
  if (!Number.isFinite(scale) || scale <= 0) throw new Error('PNG export scale must be a positive number.');

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create a 2D canvas context for PNG export.');

  // Responsive Mermaid SVGs often have width="100%", so give the image intrinsic pixel dimensions.
  root.setAttribute('width', String(width));
  root.setAttribute('height', String(height));
  const source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serializeSvg(root))}`;
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('Unable to load the Mermaid SVG image for PNG export.'));
    image.src = source;
  });

  if (options?.backgroundColor) {
    context.fillStyle = options.backgroundColor;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const png = canvas.toDataURL('image/png');
  if (png === 'data:,') throw new Error('Unable to encode the Mermaid PNG at the requested dimensions.');
  downloadDataUrl(png, filename);
}
