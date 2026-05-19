/**
 * Complete SDK Schema Types
 *
 * These types define the structure for capturing EVERY entity
 * in the After Effects SDK - functions, structs, enums, constants,
 * suites, GPU frameworks, AEIO callbacks, and more.
 */

// =============================================================================
// PARAMETER DIRECTION & ANNOTATIONS
// =============================================================================

export type ParamDirection = 'in' | 'out' | 'inout';

export interface ParamAnnotations {
  direction?: ParamDirection;
  undoable?: boolean;
  frozenIn?: string;
  optional?: boolean;
  nullable?: boolean;
}

// =============================================================================
// TYPES & TYPEDEFS
// =============================================================================

export interface SDKTypedef {
  name: string;
  baseType: string;
  resolvedType?: string; // Fully resolved (e.g., PF_Err -> A_long -> long)
  header: string;
  line: number;
  description?: string;
  isPointer?: boolean;
  isArray?: boolean;
  arraySize?: string;
}

// =============================================================================
// ENUM VALUES & ENUMS
// =============================================================================

export interface SDKEnumValue {
  name: string;
  value: number | string; // Can be numeric or expression like "1 << 5"
  numericValue?: number; // Computed numeric value
  description?: string;
  deprecatedIn?: string;
  addedIn?: string;
}

export interface SDKEnum {
  name: string;
  header: string;
  line: number;
  description?: string;
  baseType?: string; // e.g., "A_long" for typedef enum
  values: SDKEnumValue[];
  isFlags?: boolean; // True if values are bit flags
  category?: string; // e.g., "command", "outflag", "gpu", "aeio"
}

// =============================================================================
// STRUCT FIELDS & STRUCTS
// =============================================================================

export interface SDKStructField {
  name: string;
  type: string;
  description?: string;
  offset?: number;
  size?: number;
  isPointer?: boolean;
  isFunctionPointer?: boolean;
  isArray?: boolean;
  arraySize?: string;
  bitfield?: number;
  annotations?: ParamAnnotations;
}

export interface SDKStruct {
  name: string;
  header: string;
  line: number;
  description?: string;
  fields: SDKStructField[];
  isUnion?: boolean;
  isOpaque?: boolean; // Forward declaration only
  sizeof?: string;
  packAlignment?: number;
  category?: string; // e.g., "indata", "outdata", "world", "gpu", "aeio"
}

// =============================================================================
// FUNCTION PARAMETERS & FUNCTIONS
// =============================================================================

export interface SDKParameter {
  name: string;
  type: string;
  description?: string;
  direction?: ParamDirection;
  isPointer?: boolean;
  isConst?: boolean;
  isArray?: boolean;
  arraySize?: string;
  defaultValue?: string;
}

export interface SDKFunction {
  name: string;
  header: string;
  line: number;
  returnType: string;
  parameters: SDKParameter[];
  description?: string;
  suite?: string; // Which suite this belongs to
  suiteVersion?: number;
  callingConvention?: string; // SPAPI, etc.
  isCallback?: boolean;
  isUndoable?: boolean;
  addedIn?: string;
  deprecatedIn?: string;
  frozenIn?: string;
  seeAlso?: string[];
  notes?: string[];
  category?: string;
}

// =============================================================================
// SUITES
// =============================================================================

export interface SDKSuite {
  name: string;
  header: string;
  line: number;
  defineName: string; // e.g., "kAEGPProjSuite"
  versionConstant: string; // e.g., "kAEGPProjSuiteVersion6"
  version: number;
  description?: string;
  functions: string[]; // Function names in this suite
  frozenIn?: string;
  category?: string; // e.g., "effect", "aegp", "gpu", "aeio", "drawbot"
}

// =============================================================================
// MACROS & CONSTANTS
// =============================================================================

export interface SDKMacro {
  name: string;
  header: string;
  line: number;
  value?: string;
  parameters?: string[]; // For function-like macros
  expansion?: string;
  description?: string;
  isConstant?: boolean; // Simple value vs complex macro
  numericValue?: number;
  category?: string;
}

// =============================================================================
// CALLBACKS (for AEIO, hooks, etc.)
// =============================================================================

export interface SDKCallback {
  name: string;
  header: string;
  line: number;
  returnType: string;
  parameters: SDKParameter[];
  description?: string;
  parentStruct?: string; // Which function block this belongs to
  category?: string; // "aeio", "hook", "panel", etc.
  required?: boolean;
  notes?: string[];
}

// =============================================================================
// GPU FRAMEWORK
// =============================================================================

export interface SDKGPUFramework {
  name: string; // "CUDA", "OpenCL", "Metal", "DirectX"
  enumValue: string; // PF_GPU_Framework_*
  deviceType: string; // CUdevice, cl_device_id, etc.
  contextType: string;
  queueType: string;
  description?: string;
  platforms?: string[]; // "Windows", "macOS", etc.
  notes?: string[];
}

// =============================================================================
// PIXEL FORMATS
// =============================================================================

export interface SDKPixelFormat {
  name: string;
  header: string;
  value: string;
  bitsPerPixel: number;
  channels: string[]; // ["A", "R", "G", "B"]
  channelOrder: string; // "ARGB", "BGRA", etc.
  isFloat?: boolean;
  isGPU?: boolean;
  isPremiere?: boolean;
  isYUV?: boolean;
  description?: string;
}

// =============================================================================
// PATTERNS (usage examples)
// =============================================================================

export interface SDKPattern {
  name: string;
  title: string;
  description: string;
  category: string; // "rendering", "parameters", "gpu", "aeio", etc.
  relatedFunctions: string[];
  relatedStructs: string[];
  relatedEnums: string[];
  codeExample: string;
  notes: string[];
  gotchas?: string[];
}

// =============================================================================
// COMPLETE SDK SCHEMA
// =============================================================================

export interface SDKSchema {
  version: string;
  generated: string;
  sdkPath: string;
  sdkVersion?: string;

  // All entity counts for validation
  stats: {
    headers: number;
    functions: number;
    structs: number;
    enums: number;
    constants: number;
    typedefs: number;
    suites: number;
    callbacks: number;
    pixelFormats: number;
    patterns: number;
  };

  // Header file inventory
  headers: {
    [filename: string]: {
      path: string;
      category: string;
      description?: string;
      entities: {
        functions: string[];
        structs: string[];
        enums: string[];
        constants: string[];
        typedefs: string[];
      };
    };
  };

  // Main entity collections
  functions: { [name: string]: SDKFunction };
  structs: { [name: string]: SDKStruct };
  enums: { [name: string]: SDKEnum };
  constants: { [name: string]: SDKMacro };
  typedefs: { [name: string]: SDKTypedef };
  suites: { [name: string]: SDKSuite };
  callbacks: { [name: string]: SDKCallback };

  // Specialized collections
  pixelFormats: { [name: string]: SDKPixelFormat };
  gpuFrameworks: { [name: string]: SDKGPUFramework };
  patterns: { [name: string]: SDKPattern };

  // Cross-reference indices
  indices: {
    // Function lookup by suite
    bySuite: { [suiteName: string]: string[] };
    // Entity lookup by header
    byHeader: { [header: string]: string[] };
    // Entity lookup by category
    byCategory: { [category: string]: string[] };
  };
}

// =============================================================================
// PARSER STATE
// =============================================================================

export interface ParsedHeader {
  filename: string;
  path: string;
  functions: SDKFunction[];
  structs: SDKStruct[];
  enums: SDKEnum[];
  macros: SDKMacro[];
  typedefs: SDKTypedef[];
  suites: SDKSuite[];
  callbacks: SDKCallback[];
}

export interface ParserContext {
  currentHeader: string;
  ifdefStack: string[];
  currentSuite?: string;
  currentStruct?: string;
  errors: ParserError[];
  warnings: ParserWarning[];
}

export interface ParserError {
  header: string;
  line: number;
  column: number;
  message: string;
  context?: string;
}

export interface ParserWarning {
  header: string;
  line: number;
  message: string;
}
