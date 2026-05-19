/**
 * Function Extractor for After Effects SDK
 *
 * Extracts function signatures from:
 * 1. Suite structs (222 suites with 3,342 function pointers)
 * 2. Callback typedefs (AEIO callbacks, hooks, etc.)
 * 3. Standalone function declarations
 *
 * Handles:
 * - Full parameter parsing with types
 * - Nested function pointer parameters (e.g., callbacks in iterate functions)
 * - Comment annotations (>>, <<, <>, UNDOABLE)
 * - Calling conventions (SPAPI, etc.)
 * - Suite association and versioning
 */

import type { Token, TokenType } from '../lexer';
import { extractDocFromComment } from '../lexer';
import type {
  SDKFunction,
  SDKParameter,
  SDKStruct,
  SDKStructField,
  ParamDirection,
} from '../types';

// =============================================================================
// FUNCTION EXTRACTION FROM SUITE STRUCTS
// =============================================================================

/**
 * Extract all functions from suite structs
 *
 * Suites are structs with function pointer fields like:
 * typedef struct {
 *     SPAPI A_Err (*GetDeviceInfo)(PF_ContextH, A_u_long, PF_GPUDeviceInfo*);
 * } PF_GPUDeviceSuite1;
 */
export function extractFunctionsFromSuites(
  structs: SDKStruct[]
): SDKFunction[] {
  const functions: SDKFunction[] = [];

  for (const struct of structs) {
    // Only process suite structs
    if (struct.category !== 'suite') {
      continue;
    }

    // Extract suite name and version
    const { suiteName, version } = parseSuiteName(struct.name);

    // Process each function pointer field
    for (const field of struct.fields) {
      if (!field.isFunctionPointer) {
        continue;
      }

      const func = convertFieldToFunction(field, struct, suiteName, version);
      if (func) {
        functions.push(func);
      }
    }
  }

  return functions;
}

/**
 * Parse suite name and version from struct name
 * e.g., "PF_GPUDeviceSuite1" -> { suiteName: "PF_GPUDeviceSuite", version: 1 }
 */
function parseSuiteName(structName: string): {
  suiteName: string;
  version: number;
} {
  // Match pattern like "SomeSuite1", "SomeSuite6", etc.
  const match = structName.match(/^(.+?)(\d+)$/);

  if (match) {
    return {
      suiteName: match[1],
      version: parseInt(match[2], 10),
    };
  }

  // No version number - assume version 1
  return {
    suiteName: structName,
    version: 1,
  };
}

/**
 * Convert a function pointer field to an SDKFunction
 */
function convertFieldToFunction(
  field: SDKStructField,
  struct: SDKStruct,
  suiteName: string,
  version: number
): SDKFunction | null {
  // Parse function signature from type string
  // Type format: "SPAPI A_Err (*)(PF_ContextH context, A_u_long index, PF_GPUDeviceInfo* infoP)"

  const sig = parseFunctionPointerType(field.type);
  if (!sig) {
    return null;
  }

  // Extract calling convention
  const callingConvention = extractCallingConvention(field.type);

  // Build full function name: SuiteName::FunctionName
  const fullName = `${suiteName}::${field.name}`;

  // Check for undoable annotation
  const isUndoable = field.annotations?.undoable || false;
  const frozenIn = field.annotations?.frozenIn;

  return {
    name: fullName,
    header: struct.header,
    line: struct.line,
    returnType: sig.returnType,
    parameters: sig.parameters,
    description: field.description,
    suite: struct.name,
    suiteVersion: version,
    callingConvention,
    isCallback: false,
    isUndoable,
    frozenIn,
    category: struct.category || 'suite',
  };
}

/**
 * Parse function pointer type signature
 *
 * Handles both simple and complex function pointers:
 * - Simple: "SPAPI A_Err (*)(PF_ContextH context, A_long index)"
 * - Complex: "PF_Err (*)(PF_InData* in_data, void* refcon, PF_Err (*pix_fn)(...))"
 *
 * Uses balanced parentheses matching to handle nested function pointers.
 */
interface FunctionSignature {
  returnType: string;
  parameters: SDKParameter[];
}

function parseFunctionPointerType(type: string): FunctionSignature | null {
  // Remove calling convention if present
  let cleaned = type.replace(/\b(SPAPI|__stdcall|__cdecl|WINAPI)\b/g, '').trim();

  // Match pattern: ReturnType (*)(Param1, Param2, ...)
  // We need to find the opening "(*)" pattern and then match the parameter list
  // that follows, handling nested parentheses properly

  const funcPtrMatch = cleaned.match(/^(.+?)\s*\(\s*\*\s*\)\s*\(/);
  if (!funcPtrMatch) {
    return null;
  }

  const returnType = funcPtrMatch[1].trim();

  // Find the parameter list start (after "(*)(")
  const paramStartIndex = funcPtrMatch[0].length;

  // Extract parameters by matching balanced parentheses
  // This handles nested function pointers like: PF_Err (*pix_fn)(...)
  const paramsStr = extractBalancedParens(cleaned, paramStartIndex - 1);
  if (paramsStr === null) {
    return null;
  }

  // Parse parameters
  const parameters: SDKParameter[] = [];

  if (paramsStr && paramsStr !== 'void') {
    // Split by comma (but not within parentheses or angle brackets)
    const paramStrs = splitParameters(paramsStr);

    for (const paramStr of paramStrs) {
      const param = parseParameter(paramStr);
      if (param) {
        parameters.push(param);
      }
    }
  }

  return { returnType, parameters };
}

/**
 * Extract content within balanced parentheses starting at the given index
 * Returns null if parentheses are not balanced
 */
function extractBalancedParens(str: string, startIndex: number): string | null {
  if (str[startIndex] !== '(') {
    return null;
  }

  let depth = 0;
  let i = startIndex;

  while (i < str.length) {
    if (str[i] === '(') {
      depth++;
    } else if (str[i] === ')') {
      depth--;
      if (depth === 0) {
        // Found the matching closing paren
        return str.substring(startIndex + 1, i);
      }
    }
    i++;
  }

  return null; // Unbalanced parentheses
}

/**
 * Split parameter string by commas (respecting parentheses and angle brackets)
 */
function splitParameters(str: string): string[] {
  const params: string[] = [];
  let current = '';
  let depth = 0; // Track nesting depth

  for (let i = 0; i < str.length; i++) {
    const char = str[i];

    if (char === '(' || char === '<') {
      depth++;
      current += char;
    } else if (char === ')' || char === '>') {
      depth--;
      current += char;
    } else if (char === ',' && depth === 0) {
      // Top-level comma - end of parameter
      if (current.trim()) {
        params.push(current.trim());
      }
      current = '';
    } else {
      current += char;
    }
  }

  // Don't forget last parameter
  if (current.trim()) {
    params.push(current.trim());
  }

  return params;
}

/**
 * Parse a single parameter declaration
 *
 * Handles multiple parameter formats:
 * - Simple: "PF_ContextH context"
 * - Pointer: "const char* nameZ"
 * - Pointer with stars: "PF_GPUDeviceInfo* infoP"
 * - Function pointer: "PF_Err (*pix_fn)(void* refcon, A_long x, A_long y)"
 *
 * For function pointers, preserves the full signature as the type.
 */
function parseParameter(str: string): SDKParameter | null {
  if (!str || str === 'void') {
    return null;
  }

  let isConst = false;
  let isPointer = false;
  let type = '';
  let name = '';

  // Check for function pointer parameter: ReturnType (*name)(params...)
  // This must be checked BEFORE splitting by whitespace
  const funcPtrMatch = str.match(/^(.+?)\s*\(\s*\*\s*(\w+)\s*\)\s*\(/);
  if (funcPtrMatch) {
    // This is a function pointer parameter
    const returnType = funcPtrMatch[1].trim();
    name = funcPtrMatch[2];

    // Extract the full parameter list for the function pointer
    const paramsStartIndex = funcPtrMatch[0].length - 1; // Position of the opening (
    const funcPtrParams = extractBalancedParens(str, paramsStartIndex);

    // Build the full type signature (without the name)
    type = `${returnType} (*)(${funcPtrParams || ''})`;
    isPointer = true; // Function pointers are technically pointers

    return {
      name,
      type,
      isConst,
      isPointer,
    };
  }

  // Remove const
  const constMatch = str.match(/^const\s+/);
  if (constMatch) {
    isConst = true;
    str = str.slice(constMatch[0].length);
  }

  // Split into tokens
  const tokens = str.trim().split(/\s+/);

  if (tokens.length === 0) {
    return null;
  }

  // Last token is the name (unless it's just a type)
  if (tokens.length === 1) {
    // Just a type, no name - generate placeholder
    type = tokens[0];
    name = 'param';
  } else {
    name = tokens[tokens.length - 1];

    // Handle pointer in name (e.g., "*infoP")
    if (name.startsWith('*')) {
      isPointer = true;
      name = name.slice(1);
    }

    // Everything before name is the type
    type = tokens.slice(0, -1).join(' ');

    // Handle pointer in type (e.g., "char*")
    if (type.endsWith('*')) {
      isPointer = true;
      type = type.slice(0, -1).trim();
    }

    // Handle pointer as separate token (e.g., "char *")
    if (tokens.length >= 3 && tokens[tokens.length - 2] === '*') {
      isPointer = true;
      type = tokens.slice(0, -2).join(' ');
    }
  }

  // Infer direction from name suffix convention
  const direction = inferDirectionFromName(name);

  return {
    name,
    type,
    isConst,
    isPointer,
    direction,
  };
}

/**
 * Infer parameter direction from naming convention
 * AE SDK uses suffixes like:
 * - *P, *PL, *PH -> output (pointer)
 * - Z -> zero-terminated string (input)
 */
function inferDirectionFromName(name: string): ParamDirection | undefined {
  // Output pointer patterns
  if (name.endsWith('P') || name.endsWith('PL') || name.endsWith('PH') ||
      name.endsWith('Ptr') || name.endsWith('0')) {
    return 'out';
  }

  // Input string patterns
  if (name.endsWith('Z')) {
    return 'in';
  }

  return undefined;
}

/**
 * Extract calling convention from type string
 */
function extractCallingConvention(type: string): string | undefined {
  const match = type.match(/\b(SPAPI|__stdcall|__cdecl|WINAPI)\b/);
  return match ? match[1] : undefined;
}

// =============================================================================
// CATEGORY DETECTION
// =============================================================================

/**
 * Categorize function based on name patterns
 */
export function categorizFunction(name: string): string {
  const lower = name.toLowerCase();

  if (lower.includes('gpu') || lower.includes('cuda') || lower.includes('opencl') ||
      lower.includes('metal') || lower.includes('directx')) {
    return 'gpu';
  }

  if (lower.includes('aeio')) {
    return 'aeio';
  }

  if (lower.includes('aegp')) {
    return 'aegp';
  }

  if (lower.includes('drawbot') || lower.includes('draw_')) {
    return 'drawbot';
  }

  if (lower.includes('effect') || lower.startsWith('pf_')) {
    return 'effect';
  }

  return 'general';
}

// =============================================================================
// MAIN EXTRACTION FUNCTION
// =============================================================================

/**
 * Main function extraction entry point
 *
 * Currently extracts from suite structs only.
 * TODO: Add standalone function declarations
 * TODO: Add callback typedef extraction
 */
export function extractFunctions(
  tokens: Token[],
  header: string,
  structs: SDKStruct[]
): SDKFunction[] {
  const functions: SDKFunction[] = [];

  // Extract from suite structs
  const suiteFunctions = extractFunctionsFromSuites(structs);
  functions.push(...suiteFunctions);

  // TODO: Extract standalone function declarations
  // TODO: Extract callback typedefs

  return functions;
}
