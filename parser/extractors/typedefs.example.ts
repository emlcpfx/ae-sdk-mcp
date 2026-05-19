/**
 * Example usage of the typedef extractor
 * Demonstrates parsing real AE SDK typedef patterns
 */

import { Lexer } from '../lexer.ts';
import {
  extractTypedefs,
  buildTypedefResolutionMap,
  resolveTypedef,
  getTypedefChain,
  isPlatformSpecific
} from './typedefs.ts';

// Realistic AE SDK typedef examples
const sampleHeader = `
// Basic type definitions
typedef long A_long;
typedef unsigned long A_u_long;
typedef short A_short;
typedef unsigned short A_u_short;
typedef char A_char;
typedef unsigned char A_u_char;

// Error handling
typedef A_long A_Err;
typedef A_Err PF_Err;

// Pointers
typedef void* PF_ProgPtr;
typedef char* PF_CString;
typedef const char* PF_ConstCString;

// Fixed point math
typedef A_long PF_Fixed;
typedef PF_Fixed PF_FixedPoint;

// Pixel data
typedef A_u_char PF_Pixel8[4];   // ARGB
typedef unsigned short PF_Pixel16[4];

// Function pointers
typedef PF_Err (*PF_CmdFunc)(
  void* refcon,
  A_long command,
  void* params,
  void* result
);

typedef void (*PF_EventHandler)(
  PF_ProgPtr effect_ref,
  A_long event_type
);

// Platform-specific
#ifdef AE_OS_WIN
  typedef HWND PF_WindowRef;
  typedef HANDLE PF_Handle;
#else
  typedef WindowRef PF_WindowRef;
  typedef void* PF_Handle;
#endif

// GPU types
typedef void* PF_GPUDeviceSetupData;
typedef A_Err (*PF_GPURenderFunc)(
  void* device_data,
  void* render_params
);
`;

console.log('=== AE SDK Typedef Extractor Example ===\n');

// Step 1: Tokenize
console.log('Step 1: Tokenizing header...');
const lexer = new Lexer(sampleHeader);
const tokens = lexer.tokenize();
console.log(`Found ${tokens.length} tokens\n`);

// Step 2: Extract typedefs
console.log('Step 2: Extracting typedefs...');
const typedefs = extractTypedefs(tokens, 'AE_Effect.h');
console.log(`Extracted ${typedefs.length} typedefs\n`);

// Step 3: Build resolution map
console.log('Step 3: Building type resolution map...');
const typedefMap = buildTypedefResolutionMap(typedefs);
console.log(`Built resolution map with ${typedefMap.size} entries\n`);

// Step 4: Display all typedefs
console.log('=== All Typedefs ===\n');
typedefs.forEach(td => {
  console.log(`${td.name}:`);
  console.log(`  Base: ${td.baseType}`);
  if (td.resolvedType && td.resolvedType !== td.baseType) {
    console.log(`  Resolved: ${td.resolvedType}`);
  }
  if (td.isPointer) console.log(`  Type: Pointer`);
  if (td.isArray) console.log(`  Type: Array[${td.arraySize}]`);
  if (td.description) console.log(`  Description: ${td.description}`);
  console.log();
});

// Step 5: Demonstrate type resolution
console.log('=== Type Resolution Examples ===\n');

const resolutionExamples = [
  'PF_Err',
  'PF_FixedPoint',
  'PF_Pixel8',
  'PF_CmdFunc',
  'PF_WindowRef'
];

resolutionExamples.forEach(typeName => {
  const resolved = resolveTypedef(typeName, typedefMap);
  console.log(`${typeName} -> ${resolved}`);
});

// Step 6: Find typedef chains
console.log('\n=== Typedef Chains ===\n');

const baseTypes = ['long', 'unsigned long', 'void*'];

baseTypes.forEach(baseType => {
  const chain = getTypedefChain(baseType, typedefMap);
  if (chain.length > 0) {
    console.log(`Types resolving to "${baseType}":`);
    chain.forEach(name => console.log(`  - ${name}`));
    console.log();
  }
});

// Step 7: Platform-specific analysis
console.log('=== Platform-Specific Typedefs ===\n');

const platformTypedefs = typedefs.filter(isPlatformSpecific);
console.log(`Found ${platformTypedefs.length} platform-specific typedef(s):\n`);

platformTypedefs.forEach(td => {
  console.log(`${td.name}:`);
  console.log(`  ${td.description || 'Platform-specific type'}`);
  console.log();
});

// Step 8: Categorize typedefs
console.log('=== Typedef Categories ===\n');

const categories = {
  'Basic Types': typedefs.filter(td => td.name.startsWith('A_')),
  'Error Types': typedefs.filter(td => td.name.includes('Err')),
  'Pointers': typedefs.filter(td => td.isPointer && !td.baseType.includes('(')),
  'Function Pointers': typedefs.filter(td => td.isPointer && td.baseType.includes('(')),
  'Arrays': typedefs.filter(td => td.isArray),
  'Platform-Specific': platformTypedefs
};

Object.entries(categories).forEach(([category, items]) => {
  if (items.length > 0) {
    console.log(`${category}: ${items.length}`);
    items.forEach(td => console.log(`  - ${td.name}`));
    console.log();
  }
});

// Step 9: Type usage analysis
console.log('=== Most Referenced Base Types ===\n');

const baseTypeUsage = new Map<string, number>();

typedefs.forEach(td => {
  const resolved = td.resolvedType || td.baseType;
  // Extract core type (remove pointers, arrays, etc)
  const coreType = resolved.replace(/\*/g, '').replace(/\[.*\]/g, '').trim().split(/\s+/)[0];
  baseTypeUsage.set(coreType, (baseTypeUsage.get(coreType) || 0) + 1);
});

const sortedUsage = Array.from(baseTypeUsage.entries())
  .sort((a, b) => b[1] - a[1])
  .slice(0, 10);

sortedUsage.forEach(([type, count]) => {
  console.log(`${type}: ${count} typedef(s)`);
});

console.log('\n=== Summary ===\n');
console.log(`Total typedefs: ${typedefs.length}`);
console.log(`Simple typedefs: ${typedefs.filter(td => !td.isPointer && !td.isArray).length}`);
console.log(`Pointer typedefs: ${typedefs.filter(td => td.isPointer && !td.baseType.includes('(')).length}`);
console.log(`Function pointers: ${typedefs.filter(td => td.isPointer && td.baseType.includes('(')).length}`);
console.log(`Array typedefs: ${typedefs.filter(td => td.isArray).length}`);
console.log(`Platform-specific: ${platformTypedefs.length}`);
console.log();
