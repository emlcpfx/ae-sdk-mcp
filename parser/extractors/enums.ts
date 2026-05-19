/**
 * Enum Extractor for After Effects SDK Parser
 *
 * Extracts ALL enum patterns from the AE SDK:
 * - Simple anonymous enums
 * - Named enums
 * - Typedef enums
 * - Bit flag enums (hex values, shift operations)
 *
 * Handles 150+ enums across all SDK headers.
 */

import { Token, TokenType, extractDocFromComment } from '../lexer';
import { SDKEnum, SDKEnumValue } from '../types';

/**
 * Extract all enums from a token stream
 */
export function extractEnums(tokens: Token[], header: string): SDKEnum[] {
  const enums: SDKEnum[] = [];
  let i = 0;

  while (i < tokens.length) {
    const token = tokens[i];

    // Skip comments and preprocessor directives
    if (
      token.type === TokenType.BLOCK_COMMENT ||
      token.type === TokenType.LINE_COMMENT ||
      token.type === TokenType.HASH ||
      token.type === TokenType.DEFINE ||
      token.type === TokenType.IFDEF ||
      token.type === TokenType.IFNDEF ||
      token.type === TokenType.ENDIF
    ) {
      i++;
      continue;
    }

    // Pattern 1: typedef enum { ... } Name;
    // Pattern 2: enum Name { ... };
    // Pattern 3: enum { ... };
    if (token.type === TokenType.TYPEDEF || token.type === TokenType.ENUM) {
      const result = extractEnum(tokens, i, header);
      if (result) {
        enums.push(result.enumDef);
        i = result.nextIndex;
        continue;
      }
    }

    i++;
  }

  return enums;
}

/**
 * Extract a single enum definition
 */
function extractEnum(
  tokens: Token[],
  startIndex: number,
  header: string
): { enumDef: SDKEnum; nextIndex: number } | null {
  let i = startIndex;
  const startToken = tokens[i];
  const startLine = startToken.line;

  let isTypedef = false;
  let enumName = '';
  let baseType = '';
  let description = '';

  // Check for preceding comment
  if (i > 0 && isComment(tokens[i - 1])) {
    const doc = extractDocFromComment(tokens[i - 1].value);
    description = doc.text;
  }

  // Check if it's a typedef enum
  if (tokens[i].type === TokenType.TYPEDEF) {
    isTypedef = true;
    i++;

    // Skip whitespace/comments
    i = skipNonCode(tokens, i);
  }

  // Expect 'enum' keyword
  if (i >= tokens.length || tokens[i].type !== TokenType.ENUM) {
    return null;
  }
  i++;

  // Skip whitespace/comments
  i = skipNonCode(tokens, i);

  // Check for enum name (Pattern 2: enum Name { ... })
  if (i < tokens.length && tokens[i].type === TokenType.IDENTIFIER) {
    if (!isTypedef) {
      enumName = tokens[i].value;
    }
    i++;
    i = skipNonCode(tokens, i);
  }

  // Expect opening brace
  if (i >= tokens.length || tokens[i].type !== TokenType.LBRACE) {
    return null;
  }
  i++;

  // Extract enum values
  const values: SDKEnumValue[] = [];
  let currentValue = 0;
  let isFlags = false;

  while (i < tokens.length) {
    i = skipNonCode(tokens, i);

    if (i >= tokens.length) break;

    // Check for closing brace
    if (tokens[i].type === TokenType.RBRACE) {
      i++;
      break;
    }

    // Extract enum value
    const valueResult = extractEnumValue(tokens, i, currentValue);
    if (valueResult) {
      values.push(valueResult.value);

      // Update current value for auto-increment
      if (typeof valueResult.value.numericValue === 'number') {
        currentValue = valueResult.value.numericValue + 1;
      }

      // Detect if this is a flags enum (hex values or bit shifts)
      if (
        valueResult.isHex ||
        valueResult.isBitShift ||
        (typeof valueResult.value.numericValue === 'number' &&
          isPowerOfTwo(valueResult.value.numericValue))
      ) {
        isFlags = true;
      }

      i = valueResult.nextIndex;
    } else {
      // Skip unknown tokens
      i++;
    }

    // Skip comma if present
    i = skipNonCode(tokens, i);
    if (i < tokens.length && tokens[i].type === TokenType.COMMA) {
      i++;
    }
  }

  // Skip whitespace/comments after closing brace
  i = skipNonCode(tokens, i);

  // For typedef enum, the name comes after the closing brace
  if (isTypedef && i < tokens.length && tokens[i].type === TokenType.IDENTIFIER) {
    enumName = tokens[i].value;
    i++;
  }

  // Skip to semicolon
  while (i < tokens.length && tokens[i].type !== TokenType.SEMICOLON) {
    i++;
  }
  if (i < tokens.length && tokens[i].type === TokenType.SEMICOLON) {
    i++;
  }

  // If no name found, generate one based on first value
  if (!enumName && values.length > 0) {
    enumName = generateEnumName(values[0].name);
  }

  // Detect category from enum name or first value
  const category = detectCategory(enumName, values);

  return {
    enumDef: {
      name: enumName,
      header,
      line: startLine,
      description: description || undefined,
      baseType: isTypedef ? baseType : undefined,
      values,
      isFlags,
      category,
    },
    nextIndex: i,
  };
}

/**
 * Extract a single enum value (e.g., "PF_Cmd_ABOUT = 0")
 */
function extractEnumValue(
  tokens: Token[],
  startIndex: number,
  defaultValue: number
): {
  value: SDKEnumValue;
  nextIndex: number;
  isHex: boolean;
  isBitShift: boolean;
} | null {
  let i = startIndex;
  let description = '';

  // Check for preceding comment
  if (i > 0 && isComment(tokens[i - 1])) {
    const doc = extractDocFromComment(tokens[i - 1].value);
    description = doc.text;
  }

  // Expect identifier (value name)
  if (i >= tokens.length || tokens[i].type !== TokenType.IDENTIFIER) {
    return null;
  }

  const name = tokens[i].value;
  i++;

  i = skipNonCode(tokens, i);

  let value: number | string = defaultValue;
  let numericValue: number | undefined = defaultValue;
  let isHex = false;
  let isBitShift = false;

  // Check for explicit value assignment
  if (i < tokens.length && tokens[i].type === TokenType.EQUALS) {
    i++;
    i = skipNonCode(tokens, i);

    // Parse the value expression
    const exprResult = parseExpression(tokens, i);
    if (exprResult) {
      value = exprResult.rawValue;
      numericValue = exprResult.numericValue;
      isHex = exprResult.isHex;
      isBitShift = exprResult.isBitShift;
      i = exprResult.nextIndex;
    }
  }

  // Check for trailing comment
  i = skipNonCode(tokens, i);
  if (i < tokens.length && isComment(tokens[i])) {
    const doc = extractDocFromComment(tokens[i].value);
    if (!description) {
      description = doc.text;
    }
    i++;
  }

  return {
    value: {
      name,
      value,
      numericValue,
      description: description || undefined,
    },
    nextIndex: i,
    isHex,
    isBitShift,
  };
}

/**
 * Parse an expression (handles numbers, hex, bit shifts, etc.)
 */
function parseExpression(
  tokens: Token[],
  startIndex: number
): {
  rawValue: string;
  numericValue: number | undefined;
  isHex: boolean;
  isBitShift: boolean;
  nextIndex: number;
} | null {
  let i = startIndex;
  const expressionTokens: Token[] = [];
  let isHex = false;
  let isBitShift = false;

  // Collect all tokens until comma, closing brace, or comment
  while (
    i < tokens.length &&
    tokens[i].type !== TokenType.COMMA &&
    tokens[i].type !== TokenType.RBRACE &&
    tokens[i].type !== TokenType.SEMICOLON &&
    !isComment(tokens[i])
  ) {
    if (
      tokens[i].type !== TokenType.WHITESPACE &&
      tokens[i].type !== TokenType.NEWLINE
    ) {
      expressionTokens.push(tokens[i]);
    }
    i++;
  }

  if (expressionTokens.length === 0) {
    return null;
  }

  // Build raw value string
  const rawValue = expressionTokens.map((t) => t.value).join(' ');

  // Detect hex values
  if (expressionTokens.some((t) => t.value.startsWith('0x') || t.value.startsWith('0X'))) {
    isHex = true;
  }

  // Detect bit shift operations
  if (
    expressionTokens.some((t) => t.type === TokenType.LSHIFT || t.type === TokenType.RSHIFT)
  ) {
    isBitShift = true;
  }

  // Try to evaluate the expression
  let numericValue: number | undefined;
  try {
    numericValue = evaluateExpression(expressionTokens);
  } catch (e) {
    // If evaluation fails, leave numericValue as undefined
    numericValue = undefined;
  }

  return {
    rawValue,
    numericValue,
    isHex,
    isBitShift,
    nextIndex: i,
  };
}

/**
 * Evaluate a simple constant expression
 * Handles: numbers, hex, bit shifts, arithmetic operators
 */
function evaluateExpression(tokens: Token[]): number | undefined {
  if (tokens.length === 0) return undefined;

  // Simple case: single number
  if (tokens.length === 1 && tokens[0].type === TokenType.NUMBER) {
    return parseNumber(tokens[0].value);
  }

  // Handle unary minus/plus
  let i = 0;
  let sign = 1;
  if (tokens[i].type === TokenType.MINUS) {
    sign = -1;
    i++;
  } else if (tokens[i].type === TokenType.PLUS) {
    i++;
  }

  // Simple expression evaluator
  // This is a basic implementation that handles common patterns
  let result: number | undefined;

  // Parse first operand
  if (i < tokens.length && tokens[i].type === TokenType.NUMBER) {
    result = parseNumber(tokens[i].value);
    if (result !== undefined) {
      result *= sign;
    }
    i++;
  }

  // Parse operators and subsequent operands
  while (i < tokens.length - 1) {
    const operator = tokens[i];
    const operand = tokens[i + 1];

    if (operand.type !== TokenType.NUMBER) {
      break;
    }

    const operandValue = parseNumber(operand.value);
    if (result === undefined || operandValue === undefined) {
      return undefined;
    }

    switch (operator.type) {
      case TokenType.PLUS:
        result += operandValue;
        break;
      case TokenType.MINUS:
        result -= operandValue;
        break;
      case TokenType.STAR:
        result *= operandValue;
        break;
      case TokenType.SLASH:
        result = Math.floor(result / operandValue);
        break;
      case TokenType.LSHIFT:
        result = result << operandValue;
        break;
      case TokenType.RSHIFT:
        result = result >> operandValue;
        break;
      case TokenType.PIPE:
        result = result | operandValue;
        break;
      case TokenType.AMPERSAND:
        result = result & operandValue;
        break;
      case TokenType.CARET:
        result = result ^ operandValue;
        break;
      default:
        return result; // Unknown operator, return what we have
    }

    i += 2;
  }

  return result;
}

/**
 * Parse a number from a string (handles decimal, hex, octal)
 */
function parseNumber(value: string): number | undefined {
  // Remove suffixes (L, U, UL, etc.)
  const cleaned = value.replace(/[UuLlFf]+$/, '');

  if (cleaned.startsWith('0x') || cleaned.startsWith('0X')) {
    // Hexadecimal
    return parseInt(cleaned, 16);
  } else if (cleaned.startsWith('0') && cleaned.length > 1 && /^[0-7]+$/.test(cleaned.slice(1))) {
    // Octal
    return parseInt(cleaned, 8);
  } else {
    // Decimal or float
    const num = Number(cleaned);
    return isNaN(num) ? undefined : num;
  }
}

/**
 * Detect enum category from name and values
 */
function detectCategory(enumName: string, values: SDKEnumValue[]): string | undefined {
  const name = enumName.toLowerCase();
  const firstValueName = values.length > 0 ? values[0].name.toLowerCase() : '';

  // Check enum name patterns
  if (name.includes('cmd') || firstValueName.includes('cmd')) {
    return 'command';
  }
  if (name.includes('outflag') || firstValueName.includes('outflag')) {
    return 'outflag';
  }
  if (name.includes('inflag') || firstValueName.includes('inflag')) {
    return 'inflag';
  }
  if (name.includes('gpu') || firstValueName.includes('gpu')) {
    return 'gpu';
  }
  if (name.includes('aeio') || firstValueName.includes('aeio')) {
    return 'aeio';
  }
  if (name.includes('aegp') || firstValueName.includes('aegp')) {
    return 'aegp';
  }
  if (name.includes('quality') || firstValueName.includes('quality')) {
    return 'quality';
  }
  if (name.includes('transfer') || firstValueName.includes('transfer')) {
    return 'transfer';
  }
  if (name.includes('layer') || firstValueName.includes('layer')) {
    return 'layer';
  }
  if (name.includes('param') || firstValueName.includes('param')) {
    return 'parameter';
  }
  if (name.includes('pixel') || name.includes('format') || firstValueName.includes('pixel')) {
    return 'pixelformat';
  }
  if (name.includes('world') || firstValueName.includes('world')) {
    return 'world';
  }
  if (name.includes('color') || firstValueName.includes('color')) {
    return 'color';
  }
  if (name.includes('error') || name.includes('err') || firstValueName.includes('err')) {
    return 'error';
  }

  return undefined;
}

/**
 * Generate enum name from first value name
 * E.g., "PF_Cmd_ABOUT" -> "PF_Cmd"
 */
function generateEnumName(firstValueName: string): string {
  // Try to extract prefix (everything before last underscore + word)
  const parts = firstValueName.split('_');
  if (parts.length >= 2) {
    // Remove the last part (the specific value name)
    return parts.slice(0, -1).join('_');
  }
  return 'AnonymousEnum';
}

/**
 * Check if a number is a power of two (common for bit flags)
 */
function isPowerOfTwo(n: number): boolean {
  if (n <= 0) return false;
  return (n & (n - 1)) === 0;
}

/**
 * Check if a token is a comment
 */
function isComment(token: Token): boolean {
  return (
    token.type === TokenType.BLOCK_COMMENT || token.type === TokenType.LINE_COMMENT
  );
}

/**
 * Skip non-code tokens (whitespace, newlines, comments)
 */
function skipNonCode(tokens: Token[], startIndex: number): number {
  let i = startIndex;
  while (
    i < tokens.length &&
    (tokens[i].type === TokenType.WHITESPACE ||
      tokens[i].type === TokenType.NEWLINE ||
      isComment(tokens[i]))
  ) {
    i++;
  }
  return i;
}
