import type { FlowArchEdge, FlowArchNode } from '../../core/types';
import { layoutFlowArchitecture } from '../flow-canvas/layout';
import { sanitizeMermaidId } from '../flow-canvas/toMermaid';
import type { DiagramGenerationResult } from './types';

type Kind = 'interface' | 'type' | 'class' | 'enum';
type Link = 'extends' | 'implements' | 'references';

interface Declaration {
  name: string;
  members: string[];
  references: string[];
  inheritance: { target: string; link: Link }[];
}

const identifier = /^[A-Za-z_$][\w$]*$/;
const kinds = new Set(['interface', 'type', 'class', 'enum']);
const modifiers = new Set(['public', 'private', 'protected', 'static', 'readonly', 'abstract', 'declare', 'override', 'async', 'get', 'set']);
const lexPattern = /\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60|[A-Za-z_$][\w$]*|\d+(?:\.\d+)?|=>|\r?\n|[^\s]/g;
const closeFor = new Map([['{', '}'], ['[', ']'], ['(', ')'], ['<', '>']]);

function tokenize(input: string): string[] {
  return (input.match(lexPattern) ?? []).flatMap(token => token.startsWith('//') ? []
    : token.startsWith('/*') ? token.includes('\n') ? ['\n'] : [] : [token]);
}

function isDeclaration(tokens: string[], index: number): boolean {
  if (!kinds.has(tokens[index]) || !identifier.test(tokens[index + 1] ?? '')) return false;
  const afterName = tokens[index + 2];
  return tokens[index] === 'type' ? afterName === '=' || afterName === '<'
    : afterName === '{' || afterName === '<' || afterName === 'extends'
      || afterName === 'implements' || afterName === '\n';
}

export function hasTypeScriptDeclarations(input: string): boolean {
  return tokenize(input).some((_, index, tokens) => isDeclaration(tokens, index));
}

function updateNesting(stack: string[], token: string) {
  if (stack.at(-1) === token) stack.pop();
  else if (closeFor.has(token)) stack.push(closeFor.get(token)!);
}

function matchingEnd(tokens: string[], start: number): number {
  const opening = tokens[start];
  const closing = closeFor.get(opening);
  let depth = 0;
  for (let i = start; i < tokens.length; i++) {
    if (tokens[i] === opening) depth++;
    if (tokens[i] === closing && --depth === 0) return i;
  }
  return tokens.length;
}

function splitMembers(tokens: string[], kind: Kind): string[][] {
  const groups: string[][] = [];
  let start = 0;
  const stack: string[] = [];
  function flush(end: number, next: number) {
    const group = tokens.slice(start, end).filter(token => token !== '\n');
    if (group.length) groups.push(group);
    start = next;
  }
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const preceding = tokens[i - 1];
    const next = tokens[i + 1];
    if (!stack.length && token === '{' && kind === 'class' && preceding !== ':') {
      const head = tokens.slice(start, i);
      if (head.includes('(') && !head.includes('=')) {
        i = matchingEnd(tokens, i);
        flush(start + head.length, i + 1);
        continue;
      }
    }
    updateNesting(stack, token);
    if (stack.length) continue;
    if (token === ';' || (kind !== 'class' && token === ',')
      || (token === '\n' && ![':', '=', '|', '&', '=>', ','].includes(preceding)
        && !['|', '&', '{', '=>', '='].includes(next))) {
      flush(i, i + 1);
    }
  }
  if (start < tokens.length) flush(tokens.length, tokens.length);
  return groups;
}

function safeMemberType(tokens: string[]): string {
  // Mermaid has its own generic and callback grammar; render those types as plain words.
  return tokens.join(' ')
    .replace(/\[\s*\]/g, ' Array')
    .replace(/\|/g, ' or ')
    .replace(/&/g, ' and ')
    .replace(/[^\w$ .]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 100);
}

function formatMember(tokens: string[], kind: Kind): { text: string; references: string[] } | undefined {
  const visibility = tokens.includes('private') ? '-' : tokens.includes('protected') ? '#' : '+';
  let start = 0;
  while (modifiers.has(tokens[start]) && identifier.test(tokens[start + 1] ?? '')) start++;
  if (!tokens[start]) return;
  const rawName = tokens[start].replace(/^['"]|['"]$/g, '');
  const name = rawName.replace(/[^\w$]/g, '_').replace(/\$/g, '_');
  if (!name || !/^[\w$'"]/.test(tokens[start])) return;
  if (kind === 'enum') return { text: name, references: [] };
  let next = start + 1;
  if (tokens[next] === '?' || tokens[next] === '!') next++;
  if (tokens[next] === '<') next = matchingEnd(tokens, next) + 1;
  const method = tokens[next] === '(';
  const endOfArgs = method ? matchingEnd(tokens, next) : next - 1;
  const typeStart = endOfArgs + 1;
  const type = tokens[typeStart] === ':' ? tokens.slice(typeStart + 1) : [];
  const initializer = type.indexOf('=');
  const typeTokens = initializer < 0 ? type : type.slice(0, initializer);
  const displayedType = safeMemberType(typeTokens);
  const args = method ? tokens.slice(next + 1, endOfArgs) : [];
  // Parameter names are useful in the class diagram; keep their types only for reference links.
  const parameters = splitMembers(args, 'interface')
    .map(group => group.find(token => identifier.test(token) && !modifiers.has(token))?.replace(/\$/g, '_'))
    .filter(Boolean).join(', ');
  const text = method ? visibility + name + '(' + parameters + ')' + (displayedType ? ' ' + displayedType : '')
    : visibility + (displayedType ? displayedType + ' ' : '') + name;
  return { text, references: [...typeTokens, ...args].filter(token => identifier.test(token)) };
}

function inheritanceFrom(tokens: string[]): Declaration['inheritance'] {
  const result: Declaration['inheritance'] = [];
  let link: Link | undefined;
  let wantsName = false;
  const stack: string[] = [];
  for (const token of tokens) {
    if (!stack.length) {
      if (token === 'extends' || token === 'implements') {
        link = token;
        wantsName = true;
      } else if (token === ',') {
        wantsName = true;
      } else if (link && wantsName && identifier.test(token)) {
        result.push({ target: token, link });
        wantsName = false;
      }
    }
    updateNesting(stack, token);
  }
  return result;
}

function readDeclarations(input: string): Declaration[] {
  const tokens = tokenize(input);
  const declarations: Declaration[] = [];
  for (let index = 0; index < tokens.length; index++) {
    if (!isDeclaration(tokens, index)) continue;
    const kind = tokens[index] as Kind;
    const name = tokens[index + 1];
    let cursor = index + 2;
    if (tokens[cursor] === '<') cursor = matchingEnd(tokens, cursor) + 1;
    while (tokens[cursor] === '\n') cursor++;
    const headerStart = cursor;
    const references: string[] = [];
    const members: string[] = [];
    let inheritance: Declaration['inheritance'] = [];
    if (kind === 'type' && tokens[cursor] === '=') {
      const bodyStart = ++cursor;
      const stack: string[] = [];
      for (; cursor < tokens.length; cursor++) {
        const token = tokens[cursor];
        if (!stack.length && (token === ';'
          || (token === '\n' && cursor > bodyStart && !['\n', '|', '&', '='].includes(tokens[cursor - 1])
            && !['|', '&'].includes(tokens[cursor + 1])))) break;
        updateNesting(stack, token);
      }
      const body = tokens.slice(bodyStart, cursor);
      while (body[0] === '\n') body.shift();
      if (body[0] === '{') {
        for (const group of splitMembers(body.slice(1, matchingEnd(body, 0)), kind)) {
          const member = formatMember(group, kind);
          if (member) members.push(member.text);
        }
      }
      references.push(...body.filter(token => identifier.test(token)));
    } else if (kind !== 'type') {
      const stack: string[] = [];
      while (cursor < tokens.length && (stack.length || !['{', ';'].includes(tokens[cursor]))) {
        if (!stack.length && isDeclaration(tokens, cursor)) break;
        updateNesting(stack, tokens[cursor++]);
      }
      if (tokens[cursor] !== '{') continue;
      inheritance = inheritanceFrom(tokens.slice(headerStart, cursor));
      const end = matchingEnd(tokens, cursor);
      for (const group of splitMembers(tokens.slice(cursor + 1, end), kind)) {
        const member = formatMember(group, kind);
        if (!member) continue;
        members.push(member.text);
        references.push(...member.references);
      }
      cursor = end;
    }
    index = cursor;
    if (!declarations.some(declaration => declaration.name === name)) {
      declarations.push({ name, members, references, inheritance });
    }
  }
  return declarations;
}

export function parseTypeScriptDefinitions(input: string): DiagramGenerationResult {
  const declarations = readDeclarations(input);
  const ids = new Set<string>();
  const idByName = new Map(declarations.map(({ name }) => [name, sanitizeMermaidId(name, ids)]));
  const nodes: FlowArchNode[] = declarations.map(({ name, members }) => ({
    id: idByName.get(name)!, type: 'archNode', position: { x: 0, y: 0 },
    data: { label: name, kind: 'service', subtitle: members.length + (members.length === 1 ? ' member' : ' members') },
  }));
  const edges: FlowArchEdge[] = [];
  const lines = ['classDiagram'];
  for (const { name, members } of declarations) {
    const id = idByName.get(name)!;
    if (members.length) lines.push('    class ' + id + ' {', ...members.map(member => '        ' + member), '    }');
    else lines.push('    class ' + id);
  }
  function addLink(source: string, target: string, link: Link) {
    edges.push({ id: 'type_' + edges.length, source, target, label: link });
    lines.push('    ' + (link === 'extends' ? target + ' <|-- ' + source
      : source + (link === 'implements' ? ' ..|> ' : ' --> ') + target));
  }
  for (const { name, inheritance, references } of declarations) {
    const source = idByName.get(name)!;
    const explicit = new Set<string>();
    const seenLinks = new Set<string>();
    for (const { target, link } of inheritance) {
      const id = idByName.get(target);
      const key = link + ':' + target;
      if (!id || id === source || seenLinks.has(key)) continue;
      explicit.add(target);
      seenLinks.add(key);
      addLink(source, id, link);
    }
    for (const target of new Set(references)) {
      const id = idByName.get(target);
      if (id && id !== source && !explicit.has(target)) addLink(source, id, 'references');
    }
  }
  if (!nodes.length) lines.push('    class NoTypesFound');
  return {
    source: 'heuristic', detectedKind: 'typescript-types', title: 'TypeScript types',
    summary: declarations.length + ' declarations and ' + edges.length + ' relationships.',
    mermaidCode: lines.join('\n'), nodes: layoutFlowArchitecture(nodes, edges, { direction: 'LR' }), edges,
    warnings: nodes.length ? [] : ['No TypeScript declarations were found.'],
  };
}
