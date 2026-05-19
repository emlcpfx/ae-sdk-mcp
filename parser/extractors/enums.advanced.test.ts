/**
 * Advanced test cases for enum extractor
 * Tests real-world AE SDK patterns
 */

import { Lexer } from '../lexer';
import { extractEnums } from './enums';

// Real AE SDK patterns
const complexPattern = `
/* Command codes */
enum {
    PF_Cmd_ABOUT = 0,
    PF_Cmd_GLOBAL_SETUP,
    PF_Cmd_PARAMS_SETUP,
    PF_Cmd_SEQUENCE_SETUP,
    PF_Cmd_SEQUENCE_RESETUP,
    PF_Cmd_SEQUENCE_FLATTEN,
    PF_Cmd_SEQUENCE_SETDOWN,
    PF_Cmd_DO_DIALOG,
    PF_Cmd_FRAME_SETUP,
    PF_Cmd_RENDER,
    PF_Cmd_FRAME_SETDOWN,
    PF_Cmd_USER_CHANGED_PARAM,
    PF_Cmd_UPDATE_PARAMS_UI,
    PF_Cmd_EVENT,
    PF_Cmd_GET_FLATTENED_SEQUENCE_DATA,
    PF_Cmd_QUERY_DYNAMIC_FLAGS,
    PF_Cmd_AUDIO_RENDER,
    PF_Cmd_AUDIO_SETUP,
    PF_Cmd_AUDIO_SETDOWN,
    PF_Cmd_ARBITRARY_CALLBACK,
    PF_Cmd_SMART_PRE_RENDER,
    PF_Cmd_SMART_RENDER,
    PF_Cmd_RESERVED23,
    PF_Cmd_RESERVED24,
    PF_Cmd_GPU_DEVICE_SETUP,
    PF_Cmd_GPU_DEVICE_SETDOWN,

    PF_Cmd_NUM_CMDS
};

/* Output flags - note the hex values and large bit shifts */
enum {
    PF_OutFlag_NONE = 0,
    PF_OutFlag_KEEP_RESOURCE_OPEN = 1 << 0,
    PF_OutFlag_WIDE_TIME_INPUT = 1 << 1,
    PF_OutFlag_NON_PARAM_VARY = 1 << 2,
    PF_OutFlag_RESERVED4 = 1 << 4,
    PF_OutFlag_SEQUENCE_DATA_NEEDS_FLATTENING = 1 << 5,
    PF_OutFlag_I_DO_DIALOG = 1 << 6,
    PF_OutFlag_USE_OUTPUT_EXTENT = 1 << 7,
    PF_OutFlag_SEND_DO_DIALOG = 1 << 8,
    PF_OutFlag_DISPLAY_ERROR_MESSAGE = 1 << 9,
    PF_OutFlag_I_EXPAND_BUFFER = 1 << 10,
    PF_OutFlag_PIX_INDEPENDENT = 0x00000400,
    PF_OutFlag_I_WRITE_INPUT_BUFFER = 1 << 11,
    PF_OutFlag_I_SHRINK_BUFFER = 1 << 12,
    PF_OutFlag_WORKS_IN_PLACE = 1 << 13,
    PF_OutFlag_CUSTOM_UI = 1 << 15,
    PF_OutFlag_REFRESH_UI = 1 << 16,
    PF_OutFlag_NOP_RENDER = 1 << 17,
    PF_OutFlag_I_USE_SHUTTER_ANGLE = 1 << 18,
    PF_OutFlag_I_USE_AUDIO = 1 << 19,
    PF_OutFlag_I_AM_OBSOLETE = 1 << 20,
    PF_OutFlag_FORCE_RERENDER = 1 << 21,
    PF_OutFlag_PiPL_OVERRIDES_OUTDATA_OUTFLAGS = 1 << 22,
    PF_OutFlag_I_HAVE_EXTERNAL_DEPENDENCIES = 1 << 23,
    PF_OutFlag_DEEP_COLOR_AWARE = 0x02000000,  // 1 << 25
    PF_OutFlag_SEND_UPDATE_PARAMS_UI = 1 << 26,
    PF_OutFlag_AUDIO_FLOAT_ONLY = 1 << 27,
    PF_OutFlag_AUDIO_IFF = 1 << 28,
    PF_OutFlag_I_USE_TIMECODE = 1 << 29,
    PF_OutFlag_RESERVED30 = 1 << 30,
    PF_OutFlag_RESERVED31 = 1 << 31
};

/* Typedef enum */
typedef enum {
    PF_Quality_LO = 1,
    PF_Quality_HI = 2
} PF_Quality;

/* AEIO enum */
typedef enum {
    AEIO_Err_USE_DFLT_CALLBACK = 1,
    AEIO_Err_NONE = 0,
    AEIO_Err_FILE_NOT_FOUND = -1,
    AEIO_Err_DISK_FULL = -2
} AEIO_Err;

/* GPU Framework enum */
typedef enum {
    PF_GPU_Framework_NONE = 0,
    PF_GPU_Framework_CUDA = 1,
    PF_GPU_Framework_OPENCL = 2,
    PF_GPU_Framework_METAL = 3
} PF_GPU_Framework;
`;

function testAdvancedEnums() {
  console.log('Testing Advanced Enum Extractor\n');
  console.log('='.repeat(80));

  const lexer = new Lexer(complexPattern);
  const tokens = lexer.tokenize();
  const enums = extractEnums(tokens, 'AE_Effect.h');

  console.log(`\nExtracted ${enums.length} enums\n`);

  enums.forEach((enumDef, index) => {
    console.log(`\nEnum ${index + 1}: ${enumDef.name}`);
    console.log('-'.repeat(80));
    console.log(`  Header: ${enumDef.header}`);
    console.log(`  Line: ${enumDef.line}`);
    console.log(`  Category: ${enumDef.category || 'none'}`);
    console.log(`  Is Flags: ${enumDef.isFlags ? 'YES' : 'NO'}`);
    console.log(`  Values: ${enumDef.values.length}`);

    if (enumDef.description) {
      console.log(`  Description: ${enumDef.description}`);
    }

    // Show first 5 and last 2 values for large enums
    if (enumDef.values.length > 10) {
      console.log('\n  First 5 values:');
      enumDef.values.slice(0, 5).forEach(v => {
        console.log(`    - ${v.name} = ${v.value} (${v.numericValue})`);
      });
      console.log('    ...');
      console.log('\n  Last 2 values:');
      enumDef.values.slice(-2).forEach(v => {
        console.log(`    - ${v.name} = ${v.value} (${v.numericValue})`);
      });
    } else {
      console.log('\n  Values:');
      enumDef.values.forEach(v => {
        const desc = v.description ? ` // ${v.description}` : '';
        console.log(`    - ${v.name} = ${v.value} (${v.numericValue})${desc}`);
      });
    }
  });

  console.log('\n' + '='.repeat(80));
  console.log('\nValidation:');
  console.log(`  Total enums: ${enums.length}`);
  console.log(`  Command enum: ${enums.find(e => e.category === 'command')?.name}`);
  console.log(`  OutFlag enum: ${enums.find(e => e.category === 'outflag')?.name}`);
  console.log(`  Quality enum: ${enums.find(e => e.category === 'quality')?.name}`);
  console.log(`  AEIO enum: ${enums.find(e => e.category === 'aeio')?.name}`);
  console.log(`  GPU enum: ${enums.find(e => e.category === 'gpu')?.name}`);

  const flagEnums = enums.filter(e => e.isFlags);
  console.log(`\n  Flag enums: ${flagEnums.length}`);
  flagEnums.forEach(e => {
    console.log(`    - ${e.name} (${e.values.length} values)`);
  });

  // Validate bit shift evaluation
  const outflagEnum = enums.find(e => e.name.includes('OutFlag'));
  if (outflagEnum) {
    console.log(`\n  Bit shift evaluation test (OutFlag):`);
    const testValue = outflagEnum.values.find(v => v.name === 'PF_OutFlag_KEEP_RESOURCE_OPEN');
    if (testValue) {
      console.log(`    - ${testValue.name}: "${testValue.value}" => ${testValue.numericValue} (expected 1)`);
    }
    const testValue2 = outflagEnum.values.find(v => v.name === 'PF_OutFlag_I_EXPAND_BUFFER');
    if (testValue2) {
      console.log(`    - ${testValue2.name}: "${testValue2.value}" => ${testValue2.numericValue} (expected 1024)`);
    }
    const testValue3 = outflagEnum.values.find(v => v.name === 'PF_OutFlag_DEEP_COLOR_AWARE');
    if (testValue3) {
      console.log(`    - ${testValue3.name}: "${testValue3.value}" => 0x${testValue3.numericValue?.toString(16)} (expected 0x2000000)`);
    }
  }

  console.log('\n  All enums extracted successfully: ' + (enums.length === 5 ? 'PASS' : 'FAIL'));
  console.log('\n' + '='.repeat(80));
}

testAdvancedEnums();
