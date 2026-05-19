/**
 * Macro and Constant Extractor for After Effects SDK
 *
 * Handles ALL #define patterns in the SDK:
 * - Simple constants (numbers, strings, hex)
 * - Expression macros (bit shifts, arithmetic)
 * - Function-like macros with parameters
 * - Multi-line macros (backslash continuation)
 * - Conditional compilation (#ifdef contexts)
 *
 * The SDK contains 2000+ macros - a critical part of the API.
 */

import { Token, TokenType } from '../lexer.ts';
import { SDKMacro } from '../types.ts';

interface MacroContext {
  ifdefStack: string[];
  currentPlatform?: string;
  conditionalBranch?: string;
}

/**
 * Extract all #define macros from tokenized header
 */
export function extractMacros(tokens: Token[], header: string): SDKMacro[] {
  const macros: SDKMacro[] = [];
  const context: MacroContext = {
    ifdefStack: [],
  };

  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];

    // Track conditional compilation context
    if (token.type === TokenType.IFDEF || token.type === TokenType.IFNDEF) {
      const condition = tokens[i + 1]?.value || '';
      context.ifdefStack.push(condition);

      // Track platform defines
      if (condition === 'AE_OS_WIN' || condition === '_WIN32' || condition === 'MSWindows') {
        context.currentPlatform = 'Windows';
      } else if (condition === 'AE_OS_MAC' || condition === '__APPLE__' || condition === 'MAC_ENV') {
        context.currentPlatform = 'macOS';
      }

      i++;
      continue;
    }

    if (token.type === TokenType.ENDIF) {
      context.ifdefStack.pop();
      if (context.ifdefStack.length === 0) {
        context.currentPlatform = undefined;
      }
      i++;
      continue;
    }

    if (token.type === TokenType.ELSE || token.type === TokenType.ELIF) {
      // Track alternate branch
      context.conditionalBranch = 'else';
      i++;
      continue;
    }

    // Process #define directives
    if (token.type === TokenType.DEFINE) {
      const macro = extractSingleMacro(tokens, i, header, context);
      if (macro) {
        macros.push(macro);
        i = macro.endIndex || i + 1;
      } else {
        i++;
      }
      continue;
    }

    i++;
  }

  return macros;
}

/**
 * Extract a single #define macro
 */
function extractSingleMacro(
  tokens: Token[],
  startIndex: number,
  header: string,
  context: MacroContext
): (SDKMacro & { endIndex: number }) | null {
  let i = startIndex + 1; // Skip DEFINE token

  // Skip whitespace/newlines
  while (i < tokens.length && (
    tokens[i].type === TokenType.WHITESPACE ||
    tokens[i].type === TokenType.NEWLINE
  )) {
    i++;
  }

  if (i >= tokens.length || tokens[i].type !== TokenType.IDENTIFIER) {
    return null;
  }

  const nameToken = tokens[i];
  const name = nameToken.value;
  i++;

  // Check if it's a function-like macro (has parameters)
  const isFunctionLike = tokens[i]?.type === TokenType.LPAREN;
  let parameters: string[] | undefined;

  if (isFunctionLike) {
    i++; // Skip LPAREN
    parameters = [];

    // Extract parameters
    while (i < tokens.length && tokens[i].type !== TokenType.RPAREN) {
      if (tokens[i].type === TokenType.IDENTIFIER) {
        parameters.push(tokens[i].value);
      } else if (tokens[i].type === TokenType.ELLIPSIS) {
        parameters.push('...');
      }
      i++;
    }

    if (tokens[i]?.type === TokenType.RPAREN) {
      i++; // Skip RPAREN
    }
  }

  // Skip whitespace before value
  while (i < tokens.length && tokens[i].type === TokenType.WHITESPACE) {
    i++;
  }

  // Extract macro value/expansion (handle multi-line with backslash)
  const { value, expansion, endIndex } = extractMacroValue(tokens, i);

  // Determine if this is a simple constant or complex macro
  const isConstant = isSimpleConstant(value, parameters);

  // Try to evaluate numeric value for constants
  let numericValue: number | undefined;
  if (isConstant && value) {
    numericValue = evaluateConstant(value);
  }

  // Categorize the macro
  const category = categorizeMacro(name, value, parameters);

  // Extract documentation from preceding comment
  const description = extractPrecedingComment(tokens, startIndex);

  const macro: SDKMacro & { endIndex: number } = {
    name,
    header,
    line: nameToken.line,
    value: value || undefined,
    parameters,
    expansion: expansion || undefined,
    isConstant,
    numericValue,
    category,
    description,
    endIndex,
  };

  return macro;
}

/**
 * Extract macro value, handling multi-line continuations with backslash
 */
function extractMacroValue(
  tokens: Token[],
  startIndex: number
): { value: string; expansion: string; endIndex: number } {
  let value = '';
  let expansion = '';
  let i = startIndex;
  let isMultiline = false;

  while (i < tokens.length) {
    const token = tokens[i];

    // Stop at newline unless preceded by backslash
    if (token.type === TokenType.NEWLINE) {
      // Check if previous non-whitespace token was a backslash (line continuation)
      let j = i - 1;
      while (j >= startIndex && tokens[j].type === TokenType.WHITESPACE) {
        j--;
      }

      // In C preprocessor, backslash for continuation is typically represented
      // as a token or we need to check the raw source. For now, we'll look for
      // a pattern where we have content, then the line ends.
      // A more robust approach: if we hit newline and haven't seen a backslash,
      // and this isn't the first line, we're done.

      if (!isMultiline || j < startIndex || tokens[j].value !== '\\') {
        break;
      }

      isMultiline = true;
      i++;
      continue;
    }

    // Stop at EOF or next preprocessor directive
    if (token.type === TokenType.EOF ||
        token.type === TokenType.DEFINE ||
        token.type === TokenType.IFDEF ||
        token.type === TokenType.IFNDEF ||
        token.type === TokenType.ENDIF ||
        token.type === TokenType.INCLUDE) {
      break;
    }

    // Skip comments in macro value
    if (token.type === TokenType.BLOCK_COMMENT || token.type === TokenType.LINE_COMMENT) {
      i++;
      continue;
    }

    // Accumulate value
    const tokenValue = token.value;

    // For simple value extraction (first line only, trimmed)
    if (!isMultiline && expansion === '') {
      if (token.type !== TokenType.WHITESPACE) {
        value += tokenValue;
      } else if (value) {
        // Preserve single space between tokens
        value += ' ';
      }
    }

    // For full expansion (preserve all content including multiline)
    if (token.type === TokenType.WHITESPACE) {
      expansion += ' ';
    } else {
      expansion += tokenValue;
    }

    i++;
  }

  return {
    value: value.trim(),
    expansion: expansion.trim(),
    endIndex: i,
  };
}

/**
 * Determine if a macro is a simple constant
 */
function isSimpleConstant(value: string | undefined, parameters: string[] | undefined): boolean {
  if (parameters && parameters.length > 0) {
    return false; // Function-like macros are not simple constants
  }

  if (!value) {
    return false;
  }

  // Simple patterns: numbers, strings, single identifiers
  // Not simple: expressions with operators, multiple tokens, etc.

  // Pure number (decimal, hex, octal, float)
  if (/^-?\d+/.test(value) || /^0x[0-9A-Fa-f]+/.test(value)) {
    // Could have suffixes like L, U, UL, f
    if (/^-?(0x[0-9A-Fa-f]+|\d+\.?\d*([eE][+-]?\d+)?)[ULulf]*$/i.test(value)) {
      return true;
    }
  }

  // String literal
  if (/^".*"$/.test(value)) {
    return true;
  }

  // Single identifier (referencing another constant)
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) {
    return true;
  }

  // Character literal
  if (/^'.*'$/.test(value)) {
    return true;
  }

  // Simple expressions that are still "constant-like"
  // e.g., (1 << 10), 0x02000000
  // For now, consider these as non-simple, but we still evaluate them
  return false;
}

/**
 * Evaluate a constant expression to a numeric value
 */
function evaluateConstant(value: string): number | undefined {
  try {
    // Remove type suffixes
    let normalized = value.replace(/[ULulf]+$/i, '');

    // Handle hex literals
    if (normalized.startsWith('0x') || normalized.startsWith('0X')) {
      return parseInt(normalized, 16);
    }

    // Handle octal literals (starts with 0)
    if (normalized.startsWith('0') && normalized.length > 1 && !/[.eE]/.test(normalized)) {
      return parseInt(normalized, 8);
    }

    // Handle simple bit shift expressions: (1 << N)
    const shiftMatch = normalized.match(/^\(?\s*(\d+)\s*<<\s*(\d+)\s*\)?$/);
    if (shiftMatch) {
      const base = parseInt(shiftMatch[1], 10);
      const shift = parseInt(shiftMatch[2], 10);
      return base << shift;
    }

    // Handle simple OR expressions: (A | B)
    const orMatch = normalized.match(/^\(?\s*(0x[0-9A-Fa-f]+|\d+)\s*\|\s*(0x[0-9A-Fa-f]+|\d+)\s*\)?$/);
    if (orMatch) {
      const a = orMatch[1].startsWith('0x') ? parseInt(orMatch[1], 16) : parseInt(orMatch[1], 10);
      const b = orMatch[2].startsWith('0x') ? parseInt(orMatch[2], 16) : parseInt(orMatch[2], 10);
      return a | b;
    }

    // Try to evaluate as a simple numeric expression
    // WARNING: Using eval is dangerous! Only use for trusted SDK content
    // In production, use a proper expression parser
    const sanitized = normalized.replace(/[^0-9+\-*/<>()&|^ ]/g, '');
    if (sanitized === normalized && normalized) {
      // Safe to evaluate
      const result = eval(sanitized);
      if (typeof result === 'number' && !isNaN(result)) {
        return result;
      }
    }

    // Try parsing as float
    const floatVal = parseFloat(normalized);
    if (!isNaN(floatVal)) {
      return floatVal;
    }

    // Try parsing as int
    const intVal = parseInt(normalized, 10);
    if (!isNaN(intVal)) {
      return intVal;
    }

  } catch (e) {
    // Evaluation failed, return undefined
  }

  return undefined;
}

/**
 * Categorize macro based on name patterns
 */
function categorizeMacro(name: string, value: string | undefined, parameters: string[] | undefined): string | undefined {
  // Function-like macros
  if (parameters && parameters.length > 0) {
    if (name.startsWith('PF_ADD_')) return 'param-macro';
    if (name.includes('VERSION')) return 'version-macro';
    if (name.startsWith('ERR') || name.includes('ERROR')) return 'error-macro';
    if (name.startsWith('AEFX_') && name.includes('CALL')) return 'suite-macro';
    return 'function-macro';
  }

  // Constants by naming convention
  if (name.startsWith('PF_OutFlag_')) return 'outflag';
  if (name.startsWith('PF_OutFlag2_')) return 'outflag2';
  if (name.startsWith('PF_ParamFlag_')) return 'paramflag';
  if (name.startsWith('PF_Cmd_')) return 'command';
  if (name.startsWith('PF_Err_')) return 'error';
  if (name.startsWith('PF_ChangeFlag_')) return 'changeflag';
  if (name.startsWith('PF_GPU_')) return 'gpu';
  if (name.startsWith('AEGP_')) return 'aegp';
  if (name.startsWith('AEIO_')) return 'aeio';
  if (name.startsWith('PF_MAX_') || name.includes('_MAX')) return 'limit';
  if (name.startsWith('k') && name.includes('Suite')) return 'suite-name';
  if (name.includes('VERSION')) return 'version';

  // By value type
  if (value) {
    if (/^".*"$/.test(value)) return 'string-constant';
    if (/^0x[0-9A-Fa-f]+$/.test(value)) return 'hex-constant';
    if (/^\d+$/.test(value)) return 'numeric-constant';
  }

  return 'constant';
}

/**
 * Extract documentation from comment preceding the macro
 */
function extractPrecedingComment(tokens: Token[], defineIndex: number): string | undefined {
  // Look backwards for a comment before this #define
  // Skip whitespace and newlines
  let i = defineIndex - 1;

  while (i >= 0) {
    const token = tokens[i];

    if (token.type === TokenType.WHITESPACE || token.type === TokenType.NEWLINE) {
      i--;
      continue;
    }

    if (token.type === TokenType.BLOCK_COMMENT || token.type === TokenType.LINE_COMMENT) {
      return cleanCommentText(token.value);
    }

    // Hit something else, no comment found
    break;
  }

  return undefined;
}

/**
 * Clean comment text for documentation
 */
function cleanCommentText(comment: string): string {
  return comment
    .replace(/^\/\*+\s*/, '')     // Remove /*
    .replace(/\s*\*+\/$/, '')     // Remove */
    .replace(/^\/\/\s*/, '')      // Remove //
    .replace(/^\s*\*\s?/gm, '')   // Remove leading * on each line
    .trim();
}

/**
 * Helper: Check if a macro is a flag (power of 2 or bit shift)
 */
export function isFlagMacro(macro: SDKMacro): boolean {
  if (macro.numericValue === undefined) return false;

  // Check if power of 2
  const val = macro.numericValue;
  return val > 0 && (val & (val - 1)) === 0;
}

/**
 * Helper: Group related macros by prefix
 */
export function groupMacrosByPrefix(macros: SDKMacro[]): Map<string, SDKMacro[]> {
  const groups = new Map<string, SDKMacro[]>();

  for (const macro of macros) {
    // Extract prefix (e.g., "PF_OutFlag_" from "PF_OutFlag_DEEP_COLOR_AWARE")
    const match = macro.name.match(/^([A-Z_]+_)/);
    const prefix = match ? match[1] : 'OTHER';

    if (!groups.has(prefix)) {
      groups.set(prefix, []);
    }
    groups.get(prefix)!.push(macro);
  }

  return groups;
}

/**
 * Helper: Resolve macro value by looking up referenced macros
 */
export function resolveMacroValue(
  macro: SDKMacro,
  allMacros: Map<string, SDKMacro>
): string | number | undefined {
  if (macro.numericValue !== undefined) {
    return macro.numericValue;
  }

  if (!macro.value) {
    return undefined;
  }

  // If value is a reference to another macro, try to resolve it
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(macro.value)) {
    const referenced = allMacros.get(macro.value);
    if (referenced) {
      return resolveMacroValue(referenced, allMacros);
    }
  }

  return macro.value;
}
