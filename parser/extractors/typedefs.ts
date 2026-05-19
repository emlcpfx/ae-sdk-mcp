/**
 * Typedef Extractor for After Effects SDK
 *
 * Extracts and resolves all typedef patterns:
 * - Simple typedefs (typedef long A_long)
 * - Pointer typedefs (typedef void* PF_ProgPtr)
 * - Function pointer typedefs (typedef A_Err (*PF_CallbackFunc)(...))
 * - Array typedefs (typedef A_long PF_Fixed[4])
 * - Typedef chains (PF_Err -> A_long -> long)
 * - Platform-specific typedefs (#ifdef)
 *
 * Provides full resolution of typedef chains for type understanding.
 */

import { Token, TokenType, extractDocFromComment } from '../lexer.ts';
import { SDKTypedef } from '../types.ts';

/**
 * Extract all typedefs from tokenized header
 */
export function extractTypedefs(tokens: Token[], header: string): SDKTypedef[] {
  const typedefs: SDKTypedef[] = [];
  let i = 0;

  // Track ifdef stack for platform-specific typedefs
  const ifdefStack: string[] = [];

  while (i < tokens.length) {
    const token = tokens[i];

    // Track preprocessor directives for platform-specific typedefs
    if (token.type === TokenType.IFDEF || token.type === TokenType.IFNDEF) {
      i++;
      // Get the condition name
      if (i < tokens.length && tokens[i].type === TokenType.IDENTIFIER) {
        ifdefStack.push(tokens[i].value);
      }
      i++;
      continue;
    }

    if (token.type === TokenType.ENDIF) {
      if (ifdefStack.length > 0) {
        ifdefStack.pop();
      }
      i++;
      continue;
    }

    if (token.type === TokenType.ELSE || token.type === TokenType.ELIF) {
      // For simplicity, we'll track this but not deeply analyze branches
      i++;
      continue;
    }

    // Look for typedef keyword
    if (token.type === TokenType.TYPEDEF) {
      const result = parseTypedef(tokens, i, header, ifdefStack);
      if (result.typedef) {
        typedefs.push(result.typedef);
      }
      i = result.nextIndex;
      continue;
    }

    i++;
  }

  return typedefs;
}

/**
 * Parse a single typedef declaration
 */
function parseTypedef(
  tokens: Token[],
  startIndex: number,
  header: string,
  ifdefStack: string[]
): { typedef: SDKTypedef | null; nextIndex: number } {
  let i = startIndex + 1; // Skip 'typedef'
  const startLine = tokens[startIndex].line;

  // Collect any preceding comment for documentation
  let description: string | undefined;
  if (startIndex > 0) {
    const prevToken = tokens[startIndex - 1];
    if (prevToken.type === TokenType.BLOCK_COMMENT || prevToken.type === TokenType.LINE_COMMENT) {
      const doc = extractDocFromComment(prevToken.value);
      description = doc.text;
    }
  }

  // Skip whitespace/comments
  while (i < tokens.length && (
    tokens[i].type === TokenType.WHITESPACE ||
    tokens[i].type === TokenType.NEWLINE ||
    tokens[i].type === TokenType.BLOCK_COMMENT ||
    tokens[i].type === TokenType.LINE_COMMENT
  )) {
    i++;
  }

  // Check if this is a struct/union/enum typedef (handled by other extractors)
  if (i < tokens.length && (
    tokens[i].type === TokenType.STRUCT ||
    tokens[i].type === TokenType.UNION ||
    tokens[i].type === TokenType.ENUM
  )) {
    // Skip to semicolon
    while (i < tokens.length && tokens[i].type !== TokenType.SEMICOLON) {
      i++;
    }
    return { typedef: null, nextIndex: i + 1 };
  }

  // Parse the type declaration
  // This could be:
  // 1. Simple: typedef long A_long;
  // 2. Pointer: typedef void* PF_ProgPtr;
  // 3. Function pointer: typedef A_Err (*PF_CallbackFunc)(PF_InData* in_data);
  // 4. Array: typedef A_long PF_Fixed[4];

  const typeTokens: Token[] = [];
  let foundName = false;
  let typedefName = '';
  let depth = 0; // Track parentheses depth for function pointers

  while (i < tokens.length && tokens[i].type !== TokenType.SEMICOLON) {
    const token = tokens[i];

    // Skip whitespace but keep track of tokens
    if (token.type === TokenType.WHITESPACE ||
        token.type === TokenType.NEWLINE ||
        token.type === TokenType.BLOCK_COMMENT ||
        token.type === TokenType.LINE_COMMENT) {
      i++;
      continue;
    }

    // Track parentheses depth
    if (token.type === TokenType.LPAREN) {
      depth++;
    } else if (token.type === TokenType.RPAREN) {
      depth--;
    }

    typeTokens.push(token);
    i++;
  }

  // Skip the semicolon
  if (i < tokens.length && tokens[i].type === TokenType.SEMICOLON) {
    i++;
  }

  // Parse the collected tokens to extract typedef info
  const typedef = parseTypedefTokens(typeTokens, startLine, header, description, ifdefStack);

  return { typedef, nextIndex: i };
}

/**
 * Parse collected typedef tokens to extract type information
 */
function parseTypedefTokens(
  tokens: Token[],
  line: number,
  header: string,
  description: string | undefined,
  ifdefStack: string[]
): SDKTypedef | null {
  if (tokens.length === 0) {
    return null;
  }

  // Check for function pointer: typedef RetType (*Name)(Params)
  const funcPtrPattern = detectFunctionPointer(tokens);
  if (funcPtrPattern) {
    return {
      name: funcPtrPattern.name,
      baseType: funcPtrPattern.signature,
      header,
      line,
      description: description || `Function pointer type${ifdefStack.length > 0 ? ` (${ifdefStack.join(', ')})` : ''}`,
      isPointer: true,
    };
  }

  // Check for array typedef: typedef BaseType Name[size]
  const arrayPattern = detectArrayTypedef(tokens);
  if (arrayPattern) {
    return {
      name: arrayPattern.name,
      baseType: arrayPattern.baseType,
      header,
      line,
      description: description || `Array type${ifdefStack.length > 0 ? ` (${ifdefStack.join(', ')})` : ''}`,
      isArray: true,
      arraySize: arrayPattern.size,
    };
  }

  // Simple typedef or pointer typedef
  // Pattern: [const] [unsigned/signed] BaseType [*]* Name
  const simplePattern = parseSimpleTypedef(tokens);
  if (simplePattern) {
    return {
      name: simplePattern.name,
      baseType: simplePattern.baseType,
      header,
      line,
      description: description || (ifdefStack.length > 0 ? `Platform-specific (${ifdefStack.join(', ')})` : undefined),
      isPointer: simplePattern.isPointer,
    };
  }

  return null;
}

/**
 * Detect function pointer typedef pattern
 * Pattern: RetType (*Name)(Params)
 */
function detectFunctionPointer(tokens: Token[]): { name: string; signature: string } | null {
  // Look for pattern: ... (*identifier) (...)
  let parenStarIndex = -1;

  for (let i = 0; i < tokens.length - 1; i++) {
    if (tokens[i].type === TokenType.LPAREN &&
        tokens[i + 1].type === TokenType.STAR) {
      parenStarIndex = i;
      break;
    }
  }

  if (parenStarIndex === -1) {
    return null;
  }

  // Find the name after (*
  let nameIndex = parenStarIndex + 2;
  while (nameIndex < tokens.length &&
         (tokens[nameIndex].type === TokenType.WHITESPACE ||
          tokens[nameIndex].type === TokenType.NEWLINE)) {
    nameIndex++;
  }

  if (nameIndex >= tokens.length || tokens[nameIndex].type !== TokenType.IDENTIFIER) {
    return null;
  }

  const name = tokens[nameIndex].value;

  // Build the full function pointer signature
  const signature = tokens.map(t => t.value).join('');

  return { name, signature };
}

/**
 * Detect array typedef pattern
 * Pattern: BaseType Name[size]
 */
function detectArrayTypedef(tokens: Token[]): { name: string; baseType: string; size: string } | null {
  // Look for [ token
  let bracketIndex = -1;
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type === TokenType.LBRACKET) {
      bracketIndex = i;
      break;
    }
  }

  if (bracketIndex === -1 || bracketIndex === 0) {
    return null;
  }

  // Name is the identifier before [
  let nameIndex = bracketIndex - 1;
  while (nameIndex >= 0 &&
         (tokens[nameIndex].type === TokenType.WHITESPACE ||
          tokens[nameIndex].type === TokenType.NEWLINE)) {
    nameIndex--;
  }

  if (nameIndex < 0 || tokens[nameIndex].type !== TokenType.IDENTIFIER) {
    return null;
  }

  const name = tokens[nameIndex].value;

  // Extract array size between [ and ]
  let size = '';
  let i = bracketIndex + 1;
  while (i < tokens.length && tokens[i].type !== TokenType.RBRACKET) {
    if (tokens[i].type !== TokenType.WHITESPACE && tokens[i].type !== TokenType.NEWLINE) {
      size += tokens[i].value;
    }
    i++;
  }

  // Base type is everything before the name
  const baseType = tokens.slice(0, nameIndex)
    .filter(t => t.type !== TokenType.WHITESPACE && t.type !== TokenType.NEWLINE)
    .map(t => t.value)
    .join(' ');

  return { name, baseType, size };
}

/**
 * Parse simple typedef or pointer typedef
 * Pattern: [const] [unsigned/signed] BaseType [*]* Name
 */
function parseSimpleTypedef(tokens: Token[]): { name: string; baseType: string; isPointer: boolean } | null {
  if (tokens.length === 0) {
    return null;
  }

  // The last identifier is the typedef name (unless there are pointers)
  // Work backwards to find the name
  let nameIndex = -1;
  let pointerCount = 0;

  // Scan from the end, skipping stars and whitespace
  for (let i = tokens.length - 1; i >= 0; i--) {
    const token = tokens[i];

    if (token.type === TokenType.WHITESPACE || token.type === TokenType.NEWLINE) {
      continue;
    }

    if (token.type === TokenType.STAR) {
      pointerCount++;
      continue;
    }

    if (token.type === TokenType.IDENTIFIER) {
      nameIndex = i;
      break;
    }

    // If we hit something else, this might not be a simple typedef
    break;
  }

  if (nameIndex === -1) {
    return null;
  }

  const name = tokens[nameIndex].value;

  // Everything before the name (and pointers) is the base type
  const baseTypeTokens = tokens.slice(0, nameIndex);

  // Build base type string, including any pointers that appear before the name
  let baseType = '';
  let basePointers = 0;

  for (const token of baseTypeTokens) {
    if (token.type === TokenType.WHITESPACE || token.type === TokenType.NEWLINE) {
      if (baseType && !baseType.endsWith(' ')) {
        baseType += ' ';
      }
      continue;
    }

    if (token.type === TokenType.STAR) {
      basePointers++;
      baseType += '*';
      continue;
    }

    baseType += token.value;
    if (token.type === TokenType.IDENTIFIER ||
        token.type === TokenType.CONST ||
        token.type === TokenType.UNSIGNED ||
        token.type === TokenType.SIGNED ||
        token.type === TokenType.LONG ||
        token.type === TokenType.SHORT ||
        token.type === TokenType.INT ||
        token.type === TokenType.CHAR_KW ||
        token.type === TokenType.VOID ||
        token.type === TokenType.FLOAT ||
        token.type === TokenType.DOUBLE) {
      baseType += ' ';
    }
  }

  // Add trailing pointers
  for (let i = 0; i < pointerCount; i++) {
    baseType += '*';
  }

  baseType = baseType.trim();
  const isPointer = pointerCount > 0 || basePointers > 0 || baseType.includes('*');

  return { name, baseType, isPointer };
}

/**
 * Resolve a typedef to its ultimate base type
 * Follows typedef chains: PF_Err -> A_long -> long
 */
export function resolveTypedef(
  name: string,
  typedefs: Map<string, SDKTypedef>,
  visited: Set<string> = new Set()
): string {
  // Prevent infinite loops in circular typedefs
  if (visited.has(name)) {
    return name;
  }

  const typedef = typedefs.get(name);
  if (!typedef) {
    // Not a typedef, return as-is (might be a primitive type)
    return name;
  }

  visited.add(name);

  // If it's a function pointer or array, return the base type as-is
  if (typedef.isArray || typedef.baseType.includes('(')) {
    return typedef.baseType;
  }

  // Extract the core type from the base type (removing pointers/const/etc)
  const coreType = extractCoreType(typedef.baseType);

  // Try to resolve the core type
  const resolved = resolveTypedef(coreType, typedefs, visited);

  // If resolved is different, reconstruct with any modifiers
  if (resolved !== coreType) {
    return typedef.baseType.replace(coreType, resolved);
  }

  return typedef.baseType;
}

/**
 * Extract the core type name from a type string
 * Examples:
 *   "const long*" -> "long"
 *   "unsigned int" -> "unsigned int"
 *   "void*" -> "void"
 */
function extractCoreType(typeStr: string): string {
  // Remove pointers
  let core = typeStr.replace(/\*/g, '').trim();

  // Remove const, volatile
  core = core.replace(/\bconst\b/g, '').trim();
  core = core.replace(/\bvolatile\b/g, '').trim();

  // For types like "unsigned long", keep both words
  // For single types, return as-is
  return core.trim();
}

/**
 * Build a complete typedef resolution map
 * Resolves all typedefs to their ultimate base types
 */
export function buildTypedefResolutionMap(typedefs: SDKTypedef[]): Map<string, SDKTypedef> {
  const typedefMap = new Map<string, SDKTypedef>();

  // First pass: populate map
  for (const typedef of typedefs) {
    typedefMap.set(typedef.name, typedef);
  }

  // Second pass: resolve all typedefs
  for (const typedef of typedefs) {
    if (!typedef.resolvedType) {
      typedef.resolvedType = resolveTypedef(typedef.name, typedefMap);
    }
  }

  return typedefMap;
}

/**
 * Get all typedefs that form a chain to a given base type
 * Example: For "long", returns ["A_long", "PF_Err", "PF_Fixed"] if they all resolve to long
 */
export function getTypedefChain(
  baseType: string,
  typedefs: Map<string, SDKTypedef>
): string[] {
  const chain: string[] = [];

  for (const [name, typedef] of typedefs.entries()) {
    const resolved = resolveTypedef(name, typedefs);
    if (resolved === baseType || resolved.includes(baseType)) {
      chain.push(name);
    }
  }

  return chain;
}

/**
 * Detect if a typedef is platform-specific based on common patterns
 */
export function isPlatformSpecific(typedef: SDKTypedef): boolean {
  const platformKeywords = [
    'WIN', 'MAC', 'LINUX', 'MSC', 'UNIX',
    'AE_OS_WIN', 'AE_OS_MAC', 'MSWindows',
    'HWND', 'WindowRef', 'HANDLE'
  ];

  // Check if description mentions platform
  if (typedef.description) {
    for (const keyword of platformKeywords) {
      if (typedef.description.includes(keyword)) {
        return true;
      }
    }
  }

  // Check if the base type contains platform-specific types
  for (const keyword of platformKeywords) {
    if (typedef.baseType.includes(keyword)) {
      return true;
    }
  }

  return false;
}
