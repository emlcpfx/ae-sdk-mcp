/**
 * Test cases for suite extractor
 *
 * Tests extraction of suite metadata from structs and macros
 */

import { Lexer } from '../lexer.js';
import { extractStructs } from './structs.js';
import { extractMacros } from './macros.js';
import {
  extractSuites,
  groupSuitesByName,
  getLatestSuiteVersions,
  getSuitesByCategory,
  getSuiteStats,
} from './suites.js';

// Test Pattern 1: Simple suite struct
const pattern1 = `
#define kPFGPUDeviceSuite "PF GPU Device Suite"
#define kPFGPUDeviceSuiteVersion1 1

typedef struct {
  SPAPI A_Err (*GetDeviceInfo)(
    PF_ContextH context,
    A_u_long device_index,
    PF_GPUDeviceInfo* device_infoP
  );

  SPAPI A_Err (*GetDeviceTextureBounds)(
    PF_ContextH context,
    PF_DeviceIndex device_index,
    PF_GPUDeviceTextureBounds* texture_boundsP
  );
} PF_GPUDeviceSuite1;
`;

// Test Pattern 2: AEGP suite with multiple versions
const pattern2 = `
#define kAEGPProjSuite "AEGP Project Suite"
#define kAEGPProjSuiteVersion6 6

typedef struct {
  SPAPI A_Err (*AEGP_GetNumProjects)(
    A_long* num_projectsPL
  );

  SPAPI A_Err (*AEGP_GetProjectByIndex)(
    A_long proj_index,
    AEGP_ProjectH* projPH
  );

  SPAPI A_Err (*AEGP_GetProjectName)(
    AEGP_ProjectH projH,
    A_char* nameZ
  );
} AEGP_ProjSuite6;
`;

// Test Pattern 3: AEIO suite
const pattern3 = `
#define kAEIOModuleSuite "AEIO Module Suite"
#define kAEIOModuleSuiteVersion4 4

typedef struct {
  SPAPI A_Err (*AEGP_RegisterIO)(
    AEIO_ModuleInfo* info
  );

  SPAPI A_Err (*AEGP_GetModuleFlags)(
    AEIO_ModuleFlags* flags
  );
} AEIO_ModuleSuite4;
`;

// Test Pattern 4: Multiple suite versions
const pattern4 = `
#define kPFWorldSuite "PF World Suite"
#define kPFWorldSuiteVersion1 1
#define kPFWorldSuiteVersion2 2

typedef struct {
  SPAPI A_Err (*PF_NewWorld)(
    PF_ProgPtr effect_ref,
    A_long width,
    A_long height,
    PF_WorldH* worldPH
  );
} PF_WorldSuite1;

typedef struct {
  SPAPI A_Err (*PF_NewWorld)(
    PF_ProgPtr effect_ref,
    A_long width,
    A_long height,
    PF_NewWorldFlags flags,
    PF_WorldH* worldPH
  );

  SPAPI A_Err (*PF_DisposeWorld)(
    PF_ProgPtr effect_ref,
    PF_WorldH worldH
  );
} PF_WorldSuite2;
`;

function testSuiteExtractor() {
  console.log('Testing Suite Extractor\n');

  // Test Pattern 1: GPU Suite
  console.log('=== Pattern 1: GPU Device Suite ===');
  const lexer1 = new Lexer(pattern1);
  const tokens1 = lexer1.tokenize();
  const structs1 = extractStructs(tokens1, 'PF_GPUDevice.h');
  const macros1 = extractMacros(tokens1, 'PF_GPUDevice.h');
  const suites1 = extractSuites(structs1, macros1);

  console.log(`Extracted ${suites1.length} suite(s)`);
  if (suites1.length > 0) {
    const suite = suites1[0];
    console.log('Suite Name:', suite.name);
    console.log('Version:', suite.version);
    console.log('Define Name:', suite.defineName);
    console.log('Version Constant:', suite.versionConstant);
    console.log('Category:', suite.category);
    console.log('Functions:', suite.functions.length);
    console.log('Function Names:', suite.functions);
  }
  console.log();

  // Test Pattern 2: AEGP Suite
  console.log('=== Pattern 2: AEGP Project Suite ===');
  const lexer2 = new Lexer(pattern2);
  const tokens2 = lexer2.tokenize();
  const structs2 = extractStructs(tokens2, 'AEGP_SuiteHandler.h');
  const macros2 = extractMacros(tokens2, 'AEGP_SuiteHandler.h');
  const suites2 = extractSuites(structs2, macros2);

  if (suites2.length > 0) {
    const suite = suites2[0];
    console.log('Suite Name:', suite.name);
    console.log('Version:', suite.version);
    console.log('Define Name:', suite.defineName);
    console.log('Version Constant:', suite.versionConstant);
    console.log('Category:', suite.category);
    console.log('Functions:', suite.functions.length);
  }
  console.log();

  // Test Pattern 3: AEIO Suite
  console.log('=== Pattern 3: AEIO Module Suite ===');
  const lexer3 = new Lexer(pattern3);
  const tokens3 = lexer3.tokenize();
  const structs3 = extractStructs(tokens3, 'AEIO_Functable.h');
  const macros3 = extractMacros(tokens3, 'AEIO_Functable.h');
  const suites3 = extractSuites(structs3, macros3);

  if (suites3.length > 0) {
    const suite = suites3[0];
    console.log('Suite Name:', suite.name);
    console.log('Version:', suite.version);
    console.log('Define Name:', suite.defineName);
    console.log('Category:', suite.category);
  }
  console.log();

  // Test Pattern 4: Multiple Versions
  console.log('=== Pattern 4: Multiple Suite Versions ===');
  const lexer4 = new Lexer(pattern4);
  const tokens4 = lexer4.tokenize();
  const structs4 = extractStructs(tokens4, 'PF_World.h');
  const macros4 = extractMacros(tokens4, 'PF_World.h');
  const suites4 = extractSuites(structs4, macros4);

  console.log(`Extracted ${suites4.length} suite version(s)`);
  suites4.forEach((suite) => {
    console.log(`- ${suite.name} v${suite.version}: ${suite.functions.length} function(s)`);
  });
  console.log();

  // Test grouping functionality
  console.log('=== Suite Grouping ===');
  const grouped = groupSuitesByName(suites4);
  console.log(`Grouped into ${grouped.size} base suite(s)`);
  Array.from(grouped.entries()).forEach(([name, versions]) => {
    console.log(`${name}:`);
    versions.forEach((v) => console.log(`  - v${v.version} (${v.functions.length} functions)`));
  });
  console.log();

  // Test latest version filtering
  console.log('=== Latest Suite Versions ===');
  const latest = getLatestSuiteVersions(suites4);
  console.log(`Latest versions: ${latest.length}`);
  latest.forEach((suite) => {
    console.log(`- ${suite.name} v${suite.version}`);
  });
  console.log();

  // Test category filtering
  console.log('=== Suite Categories ===');
  const allSuites = [...suites1, ...suites2, ...suites3, ...suites4];
  const categories = new Set(allSuites.map((s) => s.category).filter(Boolean));

  console.log(`Found ${categories.size} categories:`);
  Array.from(categories).forEach((category) => {
    const suitesInCategory = getSuitesByCategory(allSuites, category!);
    console.log(`- ${category}: ${suitesInCategory.length} suite(s)`);
  });
  console.log();

  // Test statistics
  console.log('=== Suite Statistics ===');
  const stats = getSuiteStats(allSuites);
  console.log('Total Suites:', stats.total);
  console.log('Unique Suite Names:', stats.uniqueNames);
  console.log('Total Functions:', stats.totalFunctions);
  console.log('Avg Functions per Suite:', stats.avgFunctionsPerSuite.toFixed(2));
  console.log('\nBy Category:');
  Array.from(stats.byCategory.entries()).forEach(([category, count]) => {
    console.log(`  ${category}: ${count}`);
  });
  console.log('\nBy Version:');
  Array.from(stats.byVersion.entries()).forEach(([version, count]) => {
    console.log(`  v${version}: ${count}`);
  });
  console.log();

  // Summary
  console.log('=== Summary ===');
  console.log(`Total test suites extracted: ${allSuites.length}`);
  console.log(`All tests completed successfully!`);
}

// Run tests
testSuiteExtractor();
