/**
 * Test suite for typedef extractor
 * Verifies all typedef patterns are correctly parsed and resolved
 */

import { Lexer } from '../lexer.ts';
import {
  extractTypedefs,
  resolveTypedef,
  buildTypedefResolutionMap,
  getTypedefChain,
  isPlatformSpecific
} from './typedefs.ts';

// Test data representing various typedef patterns from AE SDK
const testHeaders = {
  simple: `
    // Simple typedef
    typedef long A_long;
    typedef unsigned long A_u_long;
    typedef short A_short;
  `,

  pointer: `
    // Pointer typedefs
    typedef void* PF_ProgPtr;
    typedef char* PF_CString;
    typedef const char* PF_ConstCString;
  `,

  functionPointer: `
    // Function pointer typedefs
    typedef A_Err (*PF_CallbackFunc)(PF_InData* in_data);
    typedef void (*PF_EventHandler)(PF_EventType event);
    typedef A_Err (*PF_DrawFunc)(void* context, void* data);
  `,

  array: `
    // Array typedefs
    typedef A_long PF_Fixed[4];
    typedef unsigned char PF_Pixel[4];
    typedef double PF_Matrix[16];
  `,

  chain: `
    // Typedef chains
    typedef long A_long;
    typedef A_long PF_Err;
    typedef PF_Err (*PF_ErrorFunc)(void);
  `,

  platformSpecific: `
    // Platform-specific typedefs
    #ifdef AE_OS_WIN
      typedef HWND PF_WindowRef;
    #else
      typedef WindowRef PF_WindowRef;
    #endif

    #ifdef MSWindows
      typedef HANDLE PF_HandleRef;
    #else
      typedef void* PF_HandleRef;
    #endif
  `,

  complex: `
    // Complex real-world examples
    typedef unsigned long A_u_long;
    typedef A_u_long PF_Fixed;

    /** Function to perform rendering */
    typedef A_Err (*PF_RenderFunc)(
      PF_InData *in_data,
      PF_OutData *out_data,
      PF_ParamDef *params[],
      PF_LayerDef *output
    );

    typedef struct PF_Point {
      A_long x;
      A_long y;
    } PF_Point;
  `,
};

function runTest(name: string, headerSource: string, validator: (typedefs: any[]) => void) {
  console.log(`\n=== Test: ${name} ===`);
  try {
    const lexer = new Lexer(headerSource);
    const tokens = lexer.tokenize();
    const typedefs = extractTypedefs(tokens, `test_${name}.h`);

    console.log(`Found ${typedefs.length} typedef(s)`);
    typedefs.forEach(td => {
      console.log(`  - ${td.name}: ${td.baseType}${td.isPointer ? ' (pointer)' : ''}${td.isArray ? ' (array)' : ''}`);
      if (td.arraySize) console.log(`    Array size: ${td.arraySize}`);
      if (td.resolvedType) console.log(`    Resolved: ${td.resolvedType}`);
    });

    validator(typedefs);
    console.log(`✓ PASSED`);
  } catch (error) {
    console.log(`✗ FAILED: ${error.message}`);
    throw error;
  }
}

// Run all tests
console.log('Starting typedef extractor tests...\n');

// Test 1: Simple typedefs
runTest('Simple typedefs', testHeaders.simple, (typedefs) => {
  if (typedefs.length !== 3) {
    throw new Error(`Expected 3 typedefs, got ${typedefs.length}`);
  }

  const aLong = typedefs.find(td => td.name === 'A_long');
  if (!aLong || aLong.baseType !== 'long') {
    throw new Error('A_long typedef not parsed correctly');
  }

  const aULong = typedefs.find(td => td.name === 'A_u_long');
  if (!aULong || !aULong.baseType.includes('unsigned')) {
    throw new Error('A_u_long typedef not parsed correctly');
  }
});

// Test 2: Pointer typedefs
runTest('Pointer typedefs', testHeaders.pointer, (typedefs) => {
  if (typedefs.length !== 3) {
    throw new Error(`Expected 3 typedefs, got ${typedefs.length}`);
  }

  const progPtr = typedefs.find(td => td.name === 'PF_ProgPtr');
  if (!progPtr || !progPtr.isPointer) {
    throw new Error('PF_ProgPtr not detected as pointer');
  }

  const constCStr = typedefs.find(td => td.name === 'PF_ConstCString');
  if (!constCStr || !constCStr.baseType.includes('const')) {
    throw new Error('PF_ConstCString const qualifier lost');
  }
});

// Test 3: Function pointer typedefs
runTest('Function pointer typedefs', testHeaders.functionPointer, (typedefs) => {
  if (typedefs.length !== 3) {
    throw new Error(`Expected 3 typedefs, got ${typedefs.length}`);
  }

  const callbackFunc = typedefs.find(td => td.name === 'PF_CallbackFunc');
  if (!callbackFunc || !callbackFunc.isPointer) {
    throw new Error('PF_CallbackFunc not detected as pointer');
  }

  if (!callbackFunc.baseType.includes('(')) {
    throw new Error('Function pointer signature not captured');
  }
});

// Test 4: Array typedefs
runTest('Array typedefs', testHeaders.array, (typedefs) => {
  if (typedefs.length !== 3) {
    throw new Error(`Expected 3 typedefs, got ${typedefs.length}`);
  }

  const fixed = typedefs.find(td => td.name === 'PF_Fixed');
  if (!fixed || !fixed.isArray) {
    throw new Error('PF_Fixed not detected as array');
  }

  if (fixed.arraySize !== '4') {
    throw new Error(`Expected array size 4, got ${fixed.arraySize}`);
  }

  const matrix = typedefs.find(td => td.name === 'PF_Matrix');
  if (!matrix || matrix.arraySize !== '16') {
    throw new Error('PF_Matrix array size not correct');
  }
});

// Test 5: Typedef chains
runTest('Typedef chains', testHeaders.chain, (typedefs) => {
  if (typedefs.length !== 3) {
    throw new Error(`Expected 3 typedefs, got ${typedefs.length}`);
  }

  // Build resolution map
  const typedefMap = buildTypedefResolutionMap(typedefs);

  // Test resolution
  const pfErr = typedefs.find(td => td.name === 'PF_Err');
  if (!pfErr) {
    throw new Error('PF_Err not found');
  }

  const resolved = resolveTypedef('PF_Err', typedefMap);
  if (!resolved.includes('long')) {
    throw new Error(`PF_Err should resolve to long, got ${resolved}`);
  }

  // Test chain detection
  const chain = getTypedefChain('long', typedefMap);
  if (!chain.includes('A_long') || !chain.includes('PF_Err')) {
    throw new Error('Typedef chain not properly detected');
  }
});

// Test 6: Platform-specific typedefs
runTest('Platform-specific typedefs', testHeaders.platformSpecific, (typedefs) => {
  // Should find multiple definitions of PF_WindowRef and PF_HandleRef
  const windowRefs = typedefs.filter(td => td.name === 'PF_WindowRef');
  const handleRefs = typedefs.filter(td => td.name === 'PF_HandleRef');

  console.log(`  Platform variants: ${windowRefs.length} WindowRef, ${handleRefs.length} HandleRef`);

  // At least one of each should be found
  if (windowRefs.length === 0) {
    throw new Error('No PF_WindowRef typedef found');
  }

  if (handleRefs.length === 0) {
    throw new Error('No PF_HandleRef typedef found');
  }

  // Check platform detection
  const platformSpecificCount = typedefs.filter(isPlatformSpecific).length;
  console.log(`  Platform-specific typedefs detected: ${platformSpecificCount}`);
});

// Test 7: Complex real-world patterns
runTest('Complex patterns', testHeaders.complex, (typedefs) => {
  // Should skip struct typedef but capture others
  const nonStructTypedefs = typedefs.filter(td => td.name !== 'PF_Point');

  if (nonStructTypedefs.length < 2) {
    throw new Error('Not all non-struct typedefs found');
  }

  const renderFunc = typedefs.find(td => td.name === 'PF_RenderFunc');
  if (!renderFunc) {
    throw new Error('PF_RenderFunc function pointer not found');
  }

  if (renderFunc.description && !renderFunc.description.includes('rendering')) {
    throw new Error('Documentation not extracted for PF_RenderFunc');
  }
});

// Additional utility function tests
console.log('\n=== Testing utility functions ===\n');

// Test typedef resolution with circular references
const circularTest = `
  typedef A B;
  typedef B C;
  typedef C A;
`;

console.log('Test: Circular typedef detection');
try {
  const lexer = new Lexer(circularTest);
  const tokens = lexer.tokenize();
  const typedefs = extractTypedefs(tokens, 'circular.h');
  const typedefMap = buildTypedefResolutionMap(typedefs);

  // Should not infinite loop
  const resolved = resolveTypedef('A', typedefMap);
  console.log(`  Circular reference handled: ${resolved}`);
  console.log('✓ PASSED');
} catch (error) {
  console.log(`✗ FAILED: ${error.message}`);
}

console.log('\n=== All tests completed ===\n');

// Summary example: Show how to use the extractor
console.log('=== Usage Example ===\n');

const exampleHeader = `
typedef long A_long;
typedef A_long PF_Err;
typedef unsigned char A_u_char;
typedef A_u_char PF_Pixel8[4];
typedef PF_Err (*PF_CmdFunc)(void* data);
`;

const lexer = new Lexer(exampleHeader);
const tokens = lexer.tokenize();
const typedefs = extractTypedefs(tokens, 'example.h');
const typedefMap = buildTypedefResolutionMap(typedefs);

console.log('Extracted typedefs:');
typedefs.forEach(td => {
  console.log(`\n${td.name}:`);
  console.log(`  Base type: ${td.baseType}`);
  console.log(`  Resolved type: ${td.resolvedType || '(same as base)'}`);
  console.log(`  Is pointer: ${td.isPointer || false}`);
  console.log(`  Is array: ${td.isArray || false}`);
  if (td.arraySize) console.log(`  Array size: ${td.arraySize}`);
});

console.log('\n=== Resolution chains ===');
console.log(`PF_Err resolves to: ${resolveTypedef('PF_Err', typedefMap)}`);
console.log(`PF_Pixel8 resolves to: ${resolveTypedef('PF_Pixel8', typedefMap)}`);

const longChain = getTypedefChain('long', typedefMap);
console.log(`\nTypedefs that resolve to 'long': ${longChain.join(', ')}`);
