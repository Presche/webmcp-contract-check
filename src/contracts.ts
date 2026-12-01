export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type RecordValue = { [key: string]: unknown };
type JsonType = 'object' | 'array' | 'string' | 'boolean' | 'number' | 'integer' | 'null';
type Schema = boolean | {
  type?: JsonType;
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean;
  items?: Schema;
  enum?: Json[];
  const?: Json;
};
type Tool = { name: string; inputSchema: Schema; outputSchema?: Schema };
export type Finding = { tool: string; path: string; message: string };
const types: JsonType[] = ['object', 'array', 'string', 'boolean', 'number', 'integer', 'null'];
const keywords = new Set(['type', 'properties', 'required', 'additionalProperties', 'items', 'enum', 'const', 'title', 'description']);

function isRecord(value: unknown): value is RecordValue {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function object(value: unknown, path: string): RecordValue {
  if (!isRecord(value)) throw new Error(path + ': expected an object');
  return value;
}

function array(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(path + ': expected an array');
  return value;
}

function child(path: string, key: string) {
  return path + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1');
}

function ordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordered);
  if (!isRecord(value)) return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, ordered(value[key])]));
}

function canonical(value: unknown) {
  return JSON.stringify(ordered(value));
}

function schema(value: unknown, path: string): Schema {
  if (typeof value === 'boolean') return value;
  const source = object(value, path);
  for (const key of Object.keys(source)) {
    if (!keywords.has(key)) throw new Error(child(path, key) + ': unsupported JSON Schema keyword');
  }
  const result: Exclude<Schema, boolean> = {};
  if (Object.hasOwn(source, 'type')) {
    if (!types.includes(source.type as JsonType)) throw new Error(path + '/type: expected one supported type');
    result.type = source.type as JsonType;
  }
  if (Object.hasOwn(source, 'properties')) {
    result.properties = Object.fromEntries(
      Object.entries(object(source.properties, path + '/properties'))
        .map(([key, content]) => [key, schema(content, child(path + '/properties', key))]),
    );
  }
  if (Object.hasOwn(source, 'required')) {
    const values = array(source.required, path + '/required');
    if (values.some(item => typeof item !== 'string') || new Set(values).size !== values.length) {
      throw new Error(path + '/required: expected unique strings');
    }
    result.required = (values as string[]).sort();
  }
  if (Object.hasOwn(source, 'additionalProperties')) {
    if (typeof source.additionalProperties !== 'boolean') throw new Error(path + '/additionalProperties: expected a boolean');
    result.additionalProperties = source.additionalProperties;
  }
  if (Object.hasOwn(source, 'items')) result.items = schema(source.items, path + '/items');
  if (Object.hasOwn(source, 'const')) result.const = source.const as Json;
  if (Object.hasOwn(source, 'enum')) {
    const values = array(source.enum, path + '/enum') as Json[];
    const sorted = values.map(item => [canonical(item), item] as const).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    if (!sorted.length || new Set(sorted.map(([key]) => key)).size !== sorted.length) {
      throw new Error(path + '/enum: expected unique JSON values');
    }
    result.enum = sorted.map(([, item]) => item);
  }
  return result;
}

function matchesType(value: unknown, type: JsonType): boolean {
  switch (type) {
    case 'object': return isRecord(value);
    case 'array': return Array.isArray(value);
    case 'integer': return typeof value === 'number' && Number.isInteger(value);
    case 'null': return value === null;
    default: return typeof value === type;
  }
}

function validate(value: unknown, spec: Schema, path: string, problems: { path: string; message: string }[]) {
  if (spec === true) return;
  if (spec === false) {
    problems.push({ path, message: 'schema rejects every value' });
    return;
  }
  if (spec.type && !matchesType(value, spec.type)) {
    problems.push({ path, message: 'expected ' + spec.type });
    return;
  }
  if (Object.hasOwn(spec, 'const') && canonical(value) !== canonical(spec.const)) {
    problems.push({ path, message: 'value does not match const' });
  }
  if (spec.enum && !spec.enum.some(item => canonical(item) === canonical(value))) {
    problems.push({ path, message: 'value is not in enum' });
  }
  if (Array.isArray(value) && spec.items !== undefined) {
    const itemSchema = spec.items;
    value.forEach((item, index) => validate(item, itemSchema, child(path, String(index)), problems));
  }
  if (isRecord(value)) {
    for (const key of spec.required ?? []) {
      if (!Object.hasOwn(value, key)) problems.push({ path: child(path, key), message: 'required property is missing' });
    }
    for (const [key, item] of Object.entries(value)) {
      if (spec.properties && Object.hasOwn(spec.properties, key)) {
        validate(item, spec.properties[key], child(path, key), problems);
      } else if (spec.additionalProperties === false) {
        problems.push({ path: child(path, key), message: 'additional property is not allowed' });
      }
    }
  }
}

export function readTools(document: unknown, { allowEmpty = false } = {}): Map<string, Tool> {
  const entries = array(object(document, '$').tools, '$/tools');
  const tools = new Map<string, Tool>();
  for (const [index, entry] of entries.entries()) {
    const path = '$/tools/' + index;
    const raw = object(entry, path);
    if (typeof raw.name !== 'string' || !raw.name.trim()) throw new Error(path + '/name: expected a non-empty name');
    if (tools.has(raw.name)) throw new Error(path + '/name: duplicate tool ' + raw.name);
    const tool: Tool = { name: raw.name, inputSchema: schema(raw.inputSchema, path + '/inputSchema') };
    if (raw.outputSchema != null) tool.outputSchema = schema(raw.outputSchema, path + '/outputSchema');
    tools.set(tool.name, tool);
  }
  if (!allowEmpty && tools.size === 0) throw new Error('$/tools: expected at least one tool');
  return tools;
}

function validateCases(tools: ReadonlyMap<string, Tool>, cases: unknown[]) {
  const exercised = new Set<string>();
  const findings: Finding[] = [];
  for (const [index, value] of cases.entries()) {
    const path = '$/cases/' + index;
    const entry = object(value, path);
    if (typeof entry.tool !== 'string') throw new Error(path + '/tool: expected a name');
    if (!Object.hasOwn(entry, 'input') || !Object.hasOwn(entry, 'output')) throw new Error(path + ': missing input or output');
    const tool = tools.get(entry.tool);
    if (!tool) {
      findings.push({ tool: entry.tool, path: path + '/tool', message: 'tool is absent from the manifest' });
      continue;
    }
    exercised.add(tool.name);
    const problems: { path: string; message: string }[] = [];
    validate(entry.input, tool.inputSchema, path + '/input', problems);
    if (tool.outputSchema === undefined) {
      problems.push({ path: path + '/output', message: 'output schema is absent from the manifest' });
    } else {
      validate(entry.output, tool.outputSchema, path + '/output', problems);
    }
    findings.push(...problems.map(problem => ({ tool: tool.name, ...problem })));
  }
  return { exercised, findings };
}

export function checkCases(manifest: unknown, transcript: unknown) {
  const tools = readTools(manifest);
  const cases = array(object(transcript, '$').cases, '$/cases');
  if (cases.length === 0) throw new Error('$/cases: expected at least one invocation');
  const { findings } = validateCases(tools, cases);
  return { checked: cases.length, findings };
}

function compareTools(before: ReadonlyMap<string, Tool>, after: ReadonlyMap<string, Tool>) {
  const added: string[] = [];
  const findings: Finding[] = [];
  for (const name of [...after.keys()].sort()) if (!before.has(name)) added.push(name);
  for (const [name, tool] of [...before.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    const next = after.get(name);
    const path = child('$/tools', name);
    if (!next) {
      findings.push({ tool: name, path, message: 'tool removed' });
      continue;
    }
    for (const field of ['inputSchema', 'outputSchema'] as const) {
      if (canonical(tool[field]) !== canonical(next[field])) {
        findings.push({ tool: name, path: child(path, field), message: 'schema changed; review compatibility' });
      }
    }
  }
  return { compared: before.size, added, findings };
}

export function diffTools(previous: unknown, current: unknown) {
  return compareTools(readTools(previous), readTools(current, { allowEmpty: true }));
}

export function gateContract(baseline: unknown, capture: unknown) {
  const before = readTools(baseline);
  const after = readTools(capture, { allowEmpty: true });
  const cases = array(object(capture, '$').cases, '$/cases');
  const { compared, added, findings } = compareTools(before, after);
  const contracts = new Map([...after, ...before]);
  const replay = validateCases(contracts, cases);
  for (const name of [...before.keys()].sort()) {
    if (after.has(name) && !replay.exercised.has(name)) {
      findings.push({ tool: name, path: '$/cases', message: 'no recorded invocation for baseline tool' });
    }
  }
  return { compared, added, checked: cases.length, findings: [...findings, ...replay.findings] };
}
