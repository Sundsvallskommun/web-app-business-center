import { MUNICIPALITY_ID } from '@/config';
import { getApiBase } from '@/config/api-config';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';

interface EnumOption {
  const: string;
  title?: string;
}

interface SchemaNode {
  title?: string;
  oneOf?: EnumOption[];
  items?: SchemaNode;
  properties?: Record<string, SchemaNode>;
  $ref?: string;
}

// Just enough of an RJSF schema to resolve a field's title and its enum option
// titles. A field is either a single string (oneOf directly) or an array (oneOf
// under items), and either of them may be a reference to a shared definition
// under $defs.
export interface RjsfSchema {
  properties?: Record<string, SchemaNode>;
  $defs?: Record<string, SchemaNode>;
}

const DEFS_REF = '#/$defs/';

// Follow a node's reference to a shared definition. Only references into $defs are known.
const resolveNode = (schema: RjsfSchema | null, node?: SchemaNode): SchemaNode | undefined =>
  node?.$ref?.startsWith(DEFS_REF) ? schema?.$defs?.[node.$ref.slice(DEFS_REF.length)] : node;

const apiService = new ApiService();
const schemaBase = getApiBase('jsonschema');

// Schemas change rarely, so cache the resolved RJSF value per id for the process
// lifetime. Failed lookups are not cached, so a later request can retry.
const schemaCache = new Map<string, Promise<RjsfSchema | null>>();

const asSchema = (candidate: unknown): RjsfSchema | null => {
  if (typeof candidate === 'string') {
    try {
      return JSON.parse(candidate) as RjsfSchema;
    } catch {
      return null;
    }
  }
  if (candidate && typeof candidate === 'object') return candidate as RjsfSchema;
  return null;
};

// The RJSF schema may arrive as a JSON string or object, directly or under a
// `value`/`data` envelope depending on the upstream. Try the known shapes.
const extractSchema = (data: unknown): RjsfSchema | null => {
  const envelope = data as { value?: unknown; data?: { value?: unknown }; schema?: unknown };
  const candidates = [envelope?.value, envelope?.data?.value, envelope?.schema, data];
  for (const candidate of candidates) {
    const schema = asSchema(candidate);
    if (schema?.properties) return schema;
  }
  return null;
};

export const getRjsfSchema = (schemaId: string, user: User): Promise<RjsfSchema | null> => {
  const cached = schemaCache.get(schemaId);
  if (cached) return cached;

  const url = `${schemaBase}/${MUNICIPALITY_ID}/schemas/${schemaId}`;
  const promise = apiService
    .get<unknown>({ url }, user)
    .then(res => extractSchema(res.data))
    .catch(() => {
      schemaCache.delete(schemaId);
      return null;
    });

  schemaCache.set(schemaId, promise);
  return promise;
};

// A property, found by its path from the top of the schema: a top-level property
// by its name, one inside an object, or inside the objects of an array, by the
// names leading to it.
const propertyAt = (schema: RjsfSchema | null, path: string[]): SchemaNode | undefined => {
  let properties = schema?.properties;
  let node: SchemaNode | undefined;
  for (const name of path) {
    node = properties?.[name];
    const resolved = resolveNode(schema, node);
    properties = resolved?.properties ?? resolveNode(schema, resolved?.items)?.properties;
  }
  return node;
};

// The title of the property at a path. Undefined when the schema, the property
// or its title is unavailable.
export const propertyTitle = (schema: RjsfSchema | null, ...path: string[]): string | undefined => {
  const node = propertyAt(schema, path);
  return (node?.title ?? resolveNode(schema, node)?.title)?.trim() || undefined;
};

// The title of one of the options of the property at a path. Undefined when the
// schema, the property, the option or its title is unavailable.
export const optionTitle = (schema: RjsfSchema | null, value: string, ...path: string[]): string | undefined => {
  const property = resolveNode(schema, propertyAt(schema, path));
  const oneOf = resolveNode(schema, property?.items)?.oneOf ?? property?.oneOf;
  return oneOf?.find(option => option.const === value)?.title?.trim() || undefined;
};

// What a value holds at a path, as texts, read the way its schema describes it:
// a text as itself, a list of texts as its entries, and a coded one by the title
// of its option. Anything else at the path, or nothing, gives no texts. Without a
// schema, or for a code it has no title for, the code itself is given.
export const propertyValues = (schema: RjsfSchema | null, value: unknown, ...path: string[]): string[] => {
  const found = path.reduce<unknown>(
    (current, name) => (current && typeof current === 'object' ? (current as Record<string, unknown>)[name] : undefined),
    value,
  );
  const entries = (Array.isArray(found) ? found : [found])
    .filter((entry): entry is string => typeof entry === 'string')
    .map(entry => entry.trim())
    .filter(Boolean);
  return entries.map(entry => optionTitle(schema, entry, ...path) ?? entry);
};

// Map enum option ids to their human-readable titles for a field, handling both
// string fields (oneOf) and array fields (items.oneOf). Falls back to the raw
// values when the schema or field definition is unavailable.
export const enumTitles = (schema: RjsfSchema | null, field: string, values: string[] = []): string[] => {
  const property = resolveNode(schema, schema?.properties?.[field]);
  const oneOf = resolveNode(schema, property?.items)?.oneOf ?? property?.oneOf;
  if (!oneOf) return values;
  return values.map(value => oneOf.find(option => option.const === value)?.title ?? value);
};
