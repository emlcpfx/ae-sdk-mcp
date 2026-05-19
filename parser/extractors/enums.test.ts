/**
 * Test cases for enum extractor
 */

import { Lexer } from '../lexer';
import { extractEnums } from './enums';

// Test Pattern 1: Simple enum
const pattern1 = `
enum {
    PF_Cmd_ABOUT = 0,
    PF_Cmd_GLOBAL_SETUP,  // auto-increment
    PF_Cmd_PARAMS_SETUP = 2
};
`;

// Test Pattern 2: Typedef enum
const pattern2 = `
typedef enum {
    PF_GPU_Framework_NONE = 0,
    PF_GPU_Framework_CUDA,
    PF_GPU_Framework_OPENCL,
    PF_GPU_Framework_METAL
} PF_GPU_Framework;
`;

// Test Pattern 3: Named enum
const pattern3 = `
enum PF_Quality {
    PF_Quality_LO = 1,
    PF_Quality_HI = 2
};
`;

// Test Pattern 4: Bit flags
const pattern4 = `
enum {
    PF_OutFlag_DEEP_COLOR_AWARE = 0x02000000,  // 1 << 25
    PF_OutFlag_PIX_INDEPENDENT = 0x00000400    // 1 << 10
};
`;

// Test Pattern 5: Bit shift operations
const pattern5 = `
enum {
    PF_OutFlag_I_DO_DIALOG = 1 << 0,
    PF_OutFlag_I_AM_OBSOLETE = 1 << 1,
    PF_OutFlag_RESERVED6 = 1 << 6
};
`;

function testEnumExtractor() {
  console.log('Testing Enum Extractor\n');

  // Test Pattern 1
  console.log('=== Pattern 1: Simple enum ===');
  const lexer1 = new Lexer(pattern1);
  const tokens1 = lexer1.tokenize();
  const enums1 = extractEnums(tokens1, 'test.h');
  console.log('Extracted:', JSON.stringify(enums1, null, 2));
  console.log('Name:', enums1[0]?.name);
  console.log('Category:', enums1[0]?.category);
  console.log('Values:', enums1[0]?.values.length);
  console.log('isFlags:', enums1[0]?.isFlags);
  console.log();

  // Test Pattern 2
  console.log('=== Pattern 2: Typedef enum ===');
  const lexer2 = new Lexer(pattern2);
  const tokens2 = lexer2.tokenize();
  const enums2 = extractEnums(tokens2, 'test.h');
  console.log('Name:', enums2[0]?.name);
  console.log('Category:', enums2[0]?.category);
  console.log('Values:', enums2[0]?.values.map(v => `${v.name}=${v.numericValue}`));
  console.log();

  // Test Pattern 3
  console.log('=== Pattern 3: Named enum ===');
  const lexer3 = new Lexer(pattern3);
  const tokens3 = lexer3.tokenize();
  const enums3 = extractEnums(tokens3, 'test.h');
  console.log('Name:', enums3[0]?.name);
  console.log('Category:', enums3[0]?.category);
  console.log('Values:', enums3[0]?.values.map(v => `${v.name}=${v.numericValue}`));
  console.log();

  // Test Pattern 4
  console.log('=== Pattern 4: Bit flags (hex) ===');
  const lexer4 = new Lexer(pattern4);
  const tokens4 = lexer4.tokenize();
  const enums4 = extractEnums(tokens4, 'test.h');
  console.log('Name:', enums4[0]?.name);
  console.log('Category:', enums4[0]?.category);
  console.log('isFlags:', enums4[0]?.isFlags);
  console.log('Values:', enums4[0]?.values.map(v =>
    `${v.name}=${v.value} (0x${v.numericValue?.toString(16)})`
  ));
  console.log();

  // Test Pattern 5
  console.log('=== Pattern 5: Bit shift operations ===');
  const lexer5 = new Lexer(pattern5);
  const tokens5 = lexer5.tokenize();
  const enums5 = extractEnums(tokens5, 'test.h');
  console.log('Name:', enums5[0]?.name);
  console.log('Category:', enums5[0]?.category);
  console.log('isFlags:', enums5[0]?.isFlags);
  console.log('Values:', enums5[0]?.values.map(v =>
    `${v.name}="${v.value}" => ${v.numericValue}`
  ));
  console.log();

  // All tests
  console.log('=== Summary ===');
  const allEnums = [enums1, enums2, enums3, enums4, enums5];
  console.log('Total enums extracted:', allEnums.reduce((sum, e) => sum + e.length, 0));
  console.log('All patterns successful:', allEnums.every(e => e.length > 0));
}

testEnumExtractor();
