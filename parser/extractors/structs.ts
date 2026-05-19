/**
 * Struct Extractor for After Effects SDK
 *
 * Extracts ALL struct patterns from SDK headers:
 * - Simple typedef structs
 * - Named structs
 * - Forward declarations
 * - Unions
 * - Nested structs (flattened with dot notation)
 * - Function pointer fields (CRITICAL for suites)
 * - Bitfields
 * - Comments with >> << annotations
 *
 * This is CRITICAL - structs define 80+ suites with 1500+ functions!
 */

import { Token, TokenType, extractDocFromComment } from '../lexer.ts';
import { SDKStruct, SDKStructField, ParamAnnotations } from '../types.ts';

/**
 * Extract all structs from tokenized header
 */
export function extractStructs(tokens: Token[], header: string): SDKStruct[] {
  const structs: SDKStruct[] = [];
  let i = 0;

  while (i < tokens.length) {
    const token = tokens[i];

    // Skip comments and whitespace
    if (token.type === TokenType.BLOCK_COMMENT || token.type === TokenType.LINE_COMMENT) {
      i++;
      continue;
    }

    // Pattern: typedef struct { ... } Name;
    // Pattern: typedef struct Name { ... } Name;
    // Pattern: typedef union { ... } Name;
    // Pattern: struct Name { ... };
    // Pattern: typedef struct Name Name; (forward declaration)
    if (
      token.type === TokenType.TYPEDEF ||
      token.type === TokenType.STRUCT ||
      token.type === TokenType.UNION
    ) {
      const result = parseStruct(tokens, i, header);
      if (result) {
        structs.push(result.struct);
        i = result.nextIndex;
        continue;
      }
    }

    i++;
  }

  return structs;
}

interface ParseResult {
  struct: SDKStruct;
  nextIndex: number;
}

/**
 * Parse a struct definition starting at the given index
 */
function parseStruct(
  tokens: Token[],
  startIndex: number,
  header: string
): ParseResult | null {
  let i = startIndex;
  const token = tokens[i];
  const startLine = token.line;

  const isTypedef = token.type === TokenType.TYPEDEF;
  if (isTypedef) {
    i++; // skip typedef
  }

  // Must be struct or union
  if (
    i >= tokens.length ||
    (tokens[i].type !== TokenType.STRUCT && tokens[i].type !== TokenType.UNION)
  ) {
    return null;
  }

  const isUnion = tokens[i].type === TokenType.UNION;
  i++; // skip struct/union

  // Look for optional tag name (struct Name { ... })
  let tagName: string | null = null;
  if (i < tokens.length && tokens[i].type === TokenType.IDENTIFIER) {
    tagName = tokens[i].value;
    i++;
  }

  // Check for forward declaration: typedef struct Name Name;
  if (isTypedef && tagName && i < tokens.length && tokens[i].type === TokenType.IDENTIFIER) {
    const typedefName = tokens[i].value;
    i++;

    // Expect semicolon
    if (i < tokens.length && tokens[i].type === TokenType.SEMICOLON) {
      i++;
      return {
        struct: {
          name: typedefName,
          header,
          line: startLine,
          fields: [],
          isOpaque: true,
          isUnion,
          category: categorizeStruct(typedefName),
        },
        nextIndex: i,
      };
    }
  }

  // Expect opening brace
  if (i >= tokens.length || tokens[i].type !== TokenType.LBRACE) {
    return null;
  }
  i++; // skip {

  // Parse fields until we hit closing brace
  const fields: SDKStructField[] = [];
  let nestLevel = 1; // Track brace nesting

  while (i < tokens.length && nestLevel > 0) {
    const fieldToken = tokens[i];

    // Track brace nesting
    if (fieldToken.type === TokenType.LBRACE) {
      nestLevel++;
      i++;
      continue;
    }
    if (fieldToken.type === TokenType.RBRACE) {
      nestLevel--;
      if (nestLevel === 0) {
        i++; // skip closing }
        break;
      }
      i++;
      continue;
    }

    // Skip comments (but extract them for field documentation)
    if (
      fieldToken.type === TokenType.BLOCK_COMMENT ||
      fieldToken.type === TokenType.LINE_COMMENT
    ) {
      i++;
      continue;
    }

    // Parse field
    const fieldResult = parseField(tokens, i);
    if (fieldResult) {
      fields.push(...fieldResult.fields); // Can return multiple for nested structs
      i = fieldResult.nextIndex;
    } else {
      i++;
    }
  }

  // Get typedef name if present
  let structName = tagName || '';
  if (isTypedef && i < tokens.length && tokens[i].type === TokenType.IDENTIFIER) {
    structName = tokens[i].value;
    i++;
  }

  // Expect semicolon
  if (i < tokens.length && tokens[i].type === TokenType.SEMICOLON) {
    i++;
  }

  // If no name found, skip this struct
  if (!structName) {
    return null;
  }

  const struct: SDKStruct = {
    name: structName,
    header,
    line: startLine,
    fields,
    isUnion,
    isOpaque: false,
    category: categorizeStruct(structName),
  };

  return {
    struct,
    nextIndex: i,
  };
}

interface FieldParseResult {
  fields: SDKStructField[];
  nextIndex: number;
}

/**
 * Parse a single field (or nested struct)
 */
function parseField(tokens: Token[], startIndex: number): FieldParseResult | null {
  let i = startIndex;

  // Collect any leading comment for this field
  let fieldComment: string | null = null;
  if (
    i < tokens.length &&
    (tokens[i].type === TokenType.BLOCK_COMMENT || tokens[i].type === TokenType.LINE_COMMENT)
  ) {
    fieldComment = tokens[i].value;
    i++;
  }

  // Skip any additional whitespace/comments
  while (
    i < tokens.length &&
    (tokens[i].type === TokenType.BLOCK_COMMENT || tokens[i].type === TokenType.LINE_COMMENT)
  ) {
    if (!fieldComment) {
      fieldComment = tokens[i].value;
    }
    i++;
  }

  if (i >= tokens.length) {
    return null;
  }

  // Check for nested struct/union
  if (tokens[i].type === TokenType.STRUCT || tokens[i].type === TokenType.UNION) {
    const nestedResult = parseNestedStruct(tokens, i, fieldComment);
    if (nestedResult) {
      return nestedResult;
    }
  }

  // Parse type (can be multi-token: const unsigned long long int, etc.)
  const typeResult = parseType(tokens, i);
  if (!typeResult) {
    return null;
  }

  i = typeResult.nextIndex;
  const fieldType = typeResult.type;
  const isPointer = typeResult.isPointer;
  const isFunctionPointer = typeResult.isFunctionPointer;

  // Parse field name(s) - can have multiple: int x, y, z;
  const fields: SDKStructField[] = [];

  // Special handling for function pointers
  if (isFunctionPointer && typeResult.functionPointerName) {
    // For function pointers, the name is already captured in typeResult
    const fieldName = typeResult.functionPointerName;

    // Build the complete function pointer type signature
    // Format: returnType (*)(params)
    const fullType = `${fieldType} (*)(${typeResult.functionPointerParams || ''})`;

    // Check for trailing comment before semicolon
    let trailingComment: string | null = null;
    while (i < tokens.length && tokens[i].type !== TokenType.SEMICOLON) {
      if (
        tokens[i].type === TokenType.BLOCK_COMMENT ||
        tokens[i].type === TokenType.LINE_COMMENT
      ) {
        trailingComment = tokens[i].value;
      }
      i++;
    }

    // Skip semicolon
    if (i < tokens.length && tokens[i].type === TokenType.SEMICOLON) {
      i++;
    }

    // Check for trailing comment after semicolon
    if (
      !trailingComment &&
      i < tokens.length &&
      (tokens[i].type === TokenType.BLOCK_COMMENT || tokens[i].type === TokenType.LINE_COMMENT)
    ) {
      trailingComment = tokens[i].value;
      i++;
    }

    // Extract documentation from comments
    const commentToUse = trailingComment || fieldComment;
    let description: string | undefined;
    let annotations: ParamAnnotations | undefined;

    if (commentToUse) {
      const doc = extractDocFromComment(commentToUse);
      description = doc.text || undefined;
      if (doc.annotations.direction || doc.annotations.undoable || doc.annotations.frozenIn) {
        annotations = {
          direction: doc.annotations.direction,
          undoable: doc.annotations.undoable,
          frozenIn: doc.annotations.frozenIn,
        };
      }
    }

    const field: SDKStructField = {
      name: fieldName,
      type: fullType,
      description,
      isPointer: true, // Function pointers are pointers
      isFunctionPointer: true,
      annotations,
    };

    fields.push(field);
    return { fields, nextIndex: i };
  }

  // Regular field parsing (non-function pointer)
  while (i < tokens.length) {
    // Check for semicolon (end of field)
    if (tokens[i].type === TokenType.SEMICOLON) {
      i++;
      break;
    }

    // Check for comma (multiple fields)
    if (tokens[i].type === TokenType.COMMA) {
      i++;
      continue;
    }

    // Get field name
    if (tokens[i].type !== TokenType.IDENTIFIER) {
      i++;
      continue;
    }

    const fieldName = tokens[i].value;
    i++;

    // Check for array
    let isArray = false;
    let arraySize: string | undefined;
    if (i < tokens.length && tokens[i].type === TokenType.LBRACKET) {
      isArray = true;
      i++; // skip [

      // Get array size
      const sizeTokens: string[] = [];
      while (i < tokens.length && tokens[i].type !== TokenType.RBRACKET) {
        sizeTokens.push(tokens[i].value);
        i++;
      }
      arraySize = sizeTokens.join('');

      if (i < tokens.length && tokens[i].type === TokenType.RBRACKET) {
        i++; // skip ]
      }
    }

    // Check for bitfield
    let bitfield: number | undefined;
    if (i < tokens.length && tokens[i].type === TokenType.COLON) {
      i++; // skip :
      if (i < tokens.length && tokens[i].type === TokenType.NUMBER) {
        bitfield = parseInt(tokens[i].value, 10);
        i++;
      }
    }

    // Check for trailing comment (inline comment after field)
    let trailingComment: string | null = null;
    if (
      i < tokens.length &&
      (tokens[i].type === TokenType.BLOCK_COMMENT || tokens[i].type === TokenType.LINE_COMMENT)
    ) {
      trailingComment = tokens[i].value;
      i++;
    }

    // Extract documentation from comments
    const commentToUse = trailingComment || fieldComment;
    let description: string | undefined;
    let annotations: ParamAnnotations | undefined;

    if (commentToUse) {
      const doc = extractDocFromComment(commentToUse);
      description = doc.text || undefined;
      if (doc.annotations.direction || doc.annotations.undoable || doc.annotations.frozenIn) {
        annotations = {
          direction: doc.annotations.direction,
          undoable: doc.annotations.undoable,
          frozenIn: doc.annotations.frozenIn,
        };
      }
    }

    const field: SDKStructField = {
      name: fieldName,
      type: fieldType,
      description,
      isPointer,
      isFunctionPointer,
      isArray,
      arraySize,
      bitfield,
      annotations,
    };

    fields.push(field);
  }

  return fields.length > 0 ? { fields, nextIndex: i } : null;
}

/**
 * Parse nested struct/union
 * Flattens with dot notation for nested fields
 */
function parseNestedStruct(
  tokens: Token[],
  startIndex: number,
  leadingComment: string | null
): FieldParseResult | null {
  let i = startIndex;

  const isUnion = tokens[i].type === TokenType.UNION;
  i++; // skip struct/union

  // Optional tag name
  if (i < tokens.length && tokens[i].type === TokenType.IDENTIFIER) {
    i++; // skip tag
  }

  // Expect opening brace
  if (i >= tokens.length || tokens[i].type !== TokenType.LBRACE) {
    return null;
  }
  i++; // skip {

  // Parse nested fields
  const nestedFields: SDKStructField[] = [];
  let nestLevel = 1;

  while (i < tokens.length && nestLevel > 0) {
    if (tokens[i].type === TokenType.LBRACE) {
      nestLevel++;
      i++;
      continue;
    }
    if (tokens[i].type === TokenType.RBRACE) {
      nestLevel--;
      if (nestLevel === 0) {
        i++; // skip }
        break;
      }
      i++;
      continue;
    }

    const fieldResult = parseField(tokens, i);
    if (fieldResult) {
      nestedFields.push(...fieldResult.fields);
      i = fieldResult.nextIndex;
    } else {
      i++;
    }
  }

  // Get nested struct field name
  if (i >= tokens.length || tokens[i].type !== TokenType.IDENTIFIER) {
    return null;
  }

  const nestedFieldName = tokens[i].value;
  i++;

  // Skip semicolon
  if (i < tokens.length && tokens[i].type === TokenType.SEMICOLON) {
    i++;
  }

  // Flatten nested fields with dot notation
  const flattenedFields: SDKStructField[] = nestedFields.map((field) => ({
    ...field,
    name: `${nestedFieldName}.${field.name}`,
  }));

  return {
    fields: flattenedFields,
    nextIndex: i,
  };
}

interface TypeParseResult {
  type: string;
  isPointer: boolean;
  isFunctionPointer: boolean;
  functionPointerName?: string;
  functionPointerParams?: string;
  nextIndex: number;
}

/**
 * Parse a type declaration (can be complex)
 * Handles:
 * - Simple types: int, long, A_long
 * - Pointers: int*, void**
 * - Const: const char*
 * - Function pointers: SPAPI A_Err (*funcName)(int x, int y)
 */
function parseType(tokens: Token[], startIndex: number): TypeParseResult | null {
  let i = startIndex;
  const typeParts: string[] = [];
  let isPointer = false;
  let isFunctionPointer = false;

  // Collect type qualifiers and base type
  while (i < tokens.length) {
    const token = tokens[i];

    // Type keywords
    if (
      token.type === TokenType.CONST ||
      token.type === TokenType.STATIC ||
      token.type === TokenType.EXTERN ||
      token.type === TokenType.INLINE ||
      token.type === TokenType.VOLATILE ||
      token.type === TokenType.SIGNED ||
      token.type === TokenType.UNSIGNED ||
      token.type === TokenType.VOID ||
      token.type === TokenType.CHAR_KW ||
      token.type === TokenType.SHORT ||
      token.type === TokenType.INT ||
      token.type === TokenType.LONG ||
      token.type === TokenType.FLOAT ||
      token.type === TokenType.DOUBLE ||
      token.type === TokenType.STRUCT ||
      token.type === TokenType.UNION ||
      token.type === TokenType.ENUM
    ) {
      typeParts.push(token.value);
      i++;
      continue;
    }

    // Type identifiers (e.g., A_long, PF_ProgPtr, SPAPI)
    if (token.type === TokenType.IDENTIFIER) {
      typeParts.push(token.value);
      i++;
      continue;
    }

    break;
  }

  // Must have at least one type part
  if (typeParts.length === 0) {
    return null;
  }

  // Check for pointer
  while (i < tokens.length && tokens[i].type === TokenType.STAR) {
    isPointer = true;
    i++;
  }

  // Check for function pointer: (*funcName)(params...)
  // This needs to capture the entire signature for suite functions
  let functionPointerName = '';
  let functionPointerParams = '';

  if (i < tokens.length && tokens[i].type === TokenType.LPAREN) {
    const nextToken = tokens[i + 1];
    if (nextToken && nextToken.type === TokenType.STAR) {
      isFunctionPointer = true;

      // Skip opening ( and *
      i += 2;

      // Capture function name if present
      if (i < tokens.length && tokens[i].type === TokenType.IDENTIFIER) {
        functionPointerName = tokens[i].value;
        i++;
      }

      // Skip closing paren
      if (i < tokens.length && tokens[i].type === TokenType.RPAREN) {
        i++;
      }

      // Capture parameter list
      if (i < tokens.length && tokens[i].type === TokenType.LPAREN) {
        let parenLevel = 1;
        i++; // skip opening (

        const paramTokens: string[] = [];
        while (i < tokens.length && parenLevel > 0) {
          if (tokens[i].type === TokenType.LPAREN) {
            parenLevel++;
            paramTokens.push(tokens[i].value);
          } else if (tokens[i].type === TokenType.RPAREN) {
            parenLevel--;
            if (parenLevel > 0) {
              paramTokens.push(tokens[i].value);
            }
          } else if (tokens[i].type !== TokenType.BLOCK_COMMENT && tokens[i].type !== TokenType.LINE_COMMENT) {
            // Capture parameter tokens (skip comments)
            paramTokens.push(tokens[i].value);
          }
          i++;
        }

        functionPointerParams = paramTokens.join(' ').trim();
      }
    }
  }

  const type = typeParts.join(' ');

  return {
    type,
    isPointer,
    isFunctionPointer,
    functionPointerName,
    functionPointerParams,
    nextIndex: i,
  };
}

/**
 * Categorize struct based on name patterns
 */
function categorizeStruct(name: string): string | undefined {
  const lower = name.toLowerCase();

  // Suites (has function pointers, will be detected separately)
  if (lower.includes('suite') || lower.endsWith('_suite1') || lower.endsWith('_suite2')) {
    return 'suite';
  }

  // Effect plugin data structures
  if (lower.includes('indata')) {
    return 'indata';
  }
  if (lower.includes('outdata')) {
    return 'outdata';
  }

  // World/frame data
  if (lower.includes('world') || lower.includes('frame')) {
    return 'world';
  }

  // GPU structures
  if (lower.includes('gpu') || lower.includes('cuda') || lower.includes('opencl') || lower.includes('metal')) {
    return 'gpu';
  }

  // AEIO structures
  if (lower.startsWith('aeio') || lower.includes('aeio_')) {
    return 'aeio';
  }

  // AEGP structures
  if (lower.startsWith('aegp') || lower.includes('aegp_')) {
    return 'aegp';
  }

  // Drawbot structures
  if (lower.includes('drawbot')) {
    return 'drawbot';
  }

  return undefined;
}

/**
 * Detect if a struct is a suite (has function pointers)
 */
export function isSuiteStruct(struct: SDKStruct): boolean {
  return struct.fields.some((field) => field.isFunctionPointer);
}

/**
 * Extract function signatures from suite struct
 * Returns array of function names found in the suite
 */
export function extractSuiteFunctions(struct: SDKStruct): string[] {
  return struct.fields
    .filter((field) => field.isFunctionPointer)
    .map((field) => field.name);
}
