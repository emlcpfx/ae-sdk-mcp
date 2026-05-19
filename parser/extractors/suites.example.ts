/**
 * Example usage of the suite extractor
 * Demonstrates extracting suite metadata from AE SDK patterns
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

// Realistic AE SDK suite examples
const sampleHeader = `
// GPU Device Suite for GPU-accelerated effects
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

  SPAPI A_Err (*GetDeviceFrameworkData)(
    PF_ContextH context,
    PF_GPUFramework framework,
    void** framework_dataPP
  );
} PF_GPUDeviceSuite1;

// AEGP Project Suite - multiple versions
#define kAEGPProjSuite "AEGP Project Suite"
#define kAEGPProjSuiteVersion5 5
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

  SPAPI A_Err (*AEGP_GetProjectPath)(
    AEGP_ProjectH projH,
    AEGP_MemHandle* pathPH
  );
} AEGP_ProjSuite5;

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

  SPAPI A_Err (*AEGP_GetProjectPath)(
    AEGP_ProjectH projH,
    AEGP_MemHandle* pathPH
  );

  SPAPI A_Err (*AEGP_GetProjectTimeDisplay)(
    AEGP_ProjectH projH,
    AEGP_TimeDisplay3* time_displayP
  );

  SPAPI A_Err (*AEGP_SetProjectTimeDisplay)(
    AEGP_ProjectH projH,
    const AEGP_TimeDisplay3* time_displayP
  );
} AEGP_ProjSuite6;

// Effect World Suite for pixel data manipulation
#define kPFWorldSuite "PF World Suite"
#define kPFWorldSuiteVersion2 2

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

  SPAPI A_Err (*PF_GetPixelFormat)(
    PF_WorldH worldH,
    PF_PixelFormat* formatP
  );
} PF_WorldSuite2;

// AEIO Module Suite for I/O plugins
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

console.log('=== AE SDK Suite Extractor Example ===\n');

// Step 1: Tokenize the header
console.log('Step 1: Tokenizing header...');
const lexer = new Lexer(sampleHeader);
const tokens = lexer.tokenize();
console.log(`Found ${tokens.length} tokens\n`);

// Step 2: Extract structs and macros
console.log('Step 2: Extracting structs and macros...');
const structs = extractStructs(tokens, 'AE_Suites.h');
const macros = extractMacros(tokens, 'AE_Suites.h');
console.log(`Extracted ${structs.length} structs`);
console.log(`Extracted ${macros.length} macros\n`);

// Step 3: Extract suites
console.log('Step 3: Extracting suite metadata...');
const suites = extractSuites(structs, macros);
console.log(`Extracted ${suites.length} suite definitions\n`);

// Step 4: Display all suites
console.log('=== All Suite Definitions ===\n');
suites.forEach((suite) => {
  console.log(`${suite.name} v${suite.version}:`);
  console.log(`  Header: ${suite.header}`);
  console.log(`  Define: ${suite.defineName}`);
  console.log(`  Version Constant: ${suite.versionConstant}`);
  console.log(`  Category: ${suite.category}`);
  console.log(`  Functions: ${suite.functions.length}`);
  suite.functions.forEach((fn) => console.log(`    - ${fn}`));
  console.log();
});

// Step 5: Group by suite name
console.log('=== Suites Grouped by Name ===\n');
const grouped = groupSuitesByName(suites);
Array.from(grouped.entries()).forEach(([name, versions]) => {
  console.log(`${name}:`);
  versions.forEach((v) => {
    console.log(`  v${v.version} - ${v.functions.length} functions`);
  });
  console.log();
});

// Step 6: Get latest versions only
console.log('=== Latest Suite Versions ===\n');
const latest = getLatestSuiteVersions(suites);
latest.forEach((suite) => {
  console.log(`${suite.name} v${suite.version} - ${suite.functions.length} functions`);
});
console.log();

// Step 7: Group by category
console.log('=== Suites by Category ===\n');
const categories = ['gpu', 'aegp', 'effect', 'aeio'];
categories.forEach((category) => {
  const suitesInCategory = getSuitesByCategory(suites, category);
  if (suitesInCategory.length > 0) {
    console.log(`${category.toUpperCase()}:`);
    suitesInCategory.forEach((suite) => {
      console.log(`  - ${suite.name} v${suite.version}`);
    });
    console.log();
  }
});

// Step 8: Statistics
console.log('=== Suite Statistics ===\n');
const stats = getSuiteStats(suites);
console.log(`Total Suite Definitions: ${stats.total}`);
console.log(`Unique Suite Names: ${stats.uniqueNames}`);
console.log(`Total Functions Across All Suites: ${stats.totalFunctions}`);
console.log(`Average Functions per Suite: ${stats.avgFunctionsPerSuite.toFixed(2)}\n`);

console.log('By Category:');
Array.from(stats.byCategory.entries()).forEach(([category, count]) => {
  console.log(`  ${category}: ${count} suite(s)`);
});
console.log();

console.log('By Version:');
Array.from(stats.byVersion.entries()).forEach(([version, count]) => {
  console.log(`  v${version}: ${count} suite(s)`);
});
console.log();

// Step 9: Demonstrate practical usage
console.log('=== Practical Usage Examples ===\n');

// Example 1: Find all GPU-related suites
console.log('1. Finding all GPU suites:');
const gpuSuites = getSuitesByCategory(suites, 'gpu');
console.log(`   Found ${gpuSuites.length} GPU suite(s)`);
gpuSuites.forEach((suite) => {
  console.log(`   - ${suite.name} v${suite.version}`);
});
console.log();

// Example 2: Get latest version of a specific suite
console.log('2. Getting latest version of AEGP_ProjSuite:');
const projSuites = suites.filter((s) => s.name === 'AEGP_ProjSuite');
if (projSuites.length > 0) {
  const latestProj = projSuites[projSuites.length - 1]; // Already sorted by version
  console.log(`   Latest: v${latestProj.version} with ${latestProj.functions.length} functions`);
  console.log(`   Define: ${latestProj.defineName}`);
  console.log(`   Version Constant: ${latestProj.versionConstant}`);
}
console.log();

// Example 3: Count total functions across all latest versions
console.log('3. Total functions in latest suite versions:');
const totalFunctionsLatest = latest.reduce((sum, suite) => sum + suite.functions.length, 0);
console.log(`   ${totalFunctionsLatest} functions across ${latest.length} suites`);
console.log();

console.log('=== Summary ===\n');
console.log('The suite extractor successfully:');
console.log('✓ Parsed suite struct names and versions');
console.log('✓ Matched suite define names and version constants');
console.log('✓ Extracted function pointer signatures');
console.log('✓ Categorized suites by type (GPU, AEGP, Effect, AEIO)');
console.log('✓ Provided grouping and filtering utilities');
console.log('✓ Generated comprehensive statistics');
console.log();
