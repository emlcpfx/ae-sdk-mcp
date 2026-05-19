/**
 * Main Parser Orchestrator
 *
 * Coordinates all extractors to parse the complete After Effects SDK:
 * - 71 header files
 * - 1,500+ functions
 * - 300+ structs
 * - 150+ enums
 * - 2,000+ macros
 * - 80+ suites
 *
 * Generates complete JSON schema for MCP server consumption.
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { tokenize } from './lexer';
import { extractEnums } from './extractors/enums';
import { extractStructs } from './extractors/structs';
import { extractMacros } from './extractors/macros';
import { extractTypedefs, resolveTypedef, buildTypedefResolutionMap } from './extractors/typedefs';
import { extractFunctions } from './extractors/functions';
import { extractSuites } from './extractors/suites';
import type {
  SDKSchema,
  SDKFunction,
  SDKStruct,
  SDKEnum,
  SDKMacro,
  SDKTypedef,
  SDKSuite,
  SDKCallback,
  ParsedHeader,
} from './types';

// =============================================================================
// CONFIGURATION
// =============================================================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SDK_PATH = process.env.AE_SDK_PATH || 'D:/Work/Coding/AE_webgpu/AfterEffectsSDK/Examples/Headers';
const SCHEMA_OUTPUT_DIR = process.env.SCHEMA_OUTPUT_DIR || path.join(__dirname, '../schema');

// Header file categories for organization
const HEADER_CATEGORIES: Record<string, string> = {
  // Core Effect Framework
  'AE_Effect.h': 'core-effect',
  'AE_EffectCB.h': 'core-effect',
  'AE_EffectCBSuites.h': 'core-effect',
  'AE_EffectSuites.h': 'core-effect',
  'AE_EffectUI.h': 'core-effect',
  'AE_EffectVers.h': 'core-effect',
  'AE_AdvEffectSuites.h': 'core-effect',
  'AE_ChannelSuites.h': 'core-effect',
  'AE_CacheOnLoadSuite.h': 'core-effect',
  'AE_Macros.h': 'core-effect',

  // GPU Acceleration
  'AE_EffectGPUSuites.h': 'gpu',
  'AE_EffectPixelFormat.h': 'gpu',

  // AEIO Modules
  'AE_IO.h': 'aeio',
  'AE_IO_FileExt.h': 'aeio',

  // General Plugin Framework
  'AE_GeneralPlug.h': 'aegp',
  'AE_GeneralPlugOld.h': 'aegp',
  'AE_GeneralPlugPanels.h': 'aegp',
  'AE_GeneralPlugPre.h': 'aegp',
  'AE_GeneralPlugPost.h': 'aegp',

  // Advanced Features
  'AE_ComputeCacheSuite.h': 'advanced',
  'AE_HashSuite.h': 'advanced',
  'PF_Masks.h': 'advanced',

  // Drawbot
  'DrawbotSuite.h': 'drawbot',
  'DrawbotSuiteTypes.h': 'drawbot',

  // Infrastructure
  'AEConfig.h': 'infrastructure',
  'AEFX_SuiteHandlerTemplate.h': 'infrastructure',
  'SuiteHelper.h': 'infrastructure',
  'AE_Hook.h': 'infrastructure',
  'AE_PluginData.h': 'infrastructure',
  'A.h': 'infrastructure',
  'AE_CreatorInfo.h': 'infrastructure',
  'FIEL_Public.h': 'infrastructure',

  // Premiere Compatibility
  'PR_Public.h': 'premiere',
  'PT_Public.h': 'premiere',
  'PrSDKAESupport.h': 'premiere',
  'PrSDKPixelFormat.h': 'premiere',

  // SP/PICA Suite Architecture
  'SPBasic.h': 'sp-suite',
  'SPPlugs.h': 'sp-suite',
  'SPAccess.h': 'sp-suite',
  'SPAdapts.h': 'sp-suite',
  'SPBlocks.h': 'sp-suite',
  'SPCaches.h': 'sp-suite',
  'SPCOM.h': 'sp-suite',
  'SPConfig.h': 'sp-suite',
  'SPErrorCodes.h': 'sp-suite',
  'SPErrors.h': 'sp-suite',
  'SPFiles.h': 'sp-suite',
  'SPHost.h': 'sp-suite',
  'SPInterf.h': 'sp-suite',
  'SPMData.h': 'sp-suite',
  'SPObject.h': 'sp-suite',
  'SPPiPL.h': 'sp-suite',
  'SPProps.h': 'sp-suite',
  'SPRuntme.h': 'sp-suite',
  'SPStrngs.h': 'sp-suite',
  'SPSTSPrp.h': 'sp-suite',
  'SPSuites.h': 'sp-suite',
  'SPTypes.h': 'sp-suite',
};

// =============================================================================
// HEADER FILE DISCOVERY
// =============================================================================

/**
 * Recursively find all .h header files in SDK directory
 */
function findHeaderFiles(dir: string, baseDir: string = dir): string[] {
  const files: string[] = [];

  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        // Recurse into subdirectories
        files.push(...findHeaderFiles(fullPath, baseDir));
      } else if (entry.isFile() && entry.name.endsWith('.h')) {
        files.push(fullPath);
      }
    }
  } catch (err) {
    console.error(`Error reading directory ${dir}:`, err);
  }

  return files;
}

// =============================================================================
// SINGLE HEADER PARSING
// =============================================================================

/**
 * Parse a single header file with all extractors
 */
function parseHeaderFile(filePath: string): ParsedHeader {
  const filename = path.basename(filePath);
  console.log(`Parsing ${filename}...`);

  // Read file contents
  const content = fs.readFileSync(filePath, 'utf-8');

  // Tokenize
  const tokens = tokenize(content, filename);

  // Extract all entity types
  const enums = extractEnums(tokens, filename);
  const structs = extractStructs(tokens, filename);
  const macros = extractMacros(tokens, filename);
  const typedefs = extractTypedefs(tokens, filename);

  // Extract functions from suite structs
  const functions = extractFunctions(tokens, filename, structs);

  // Extract suite metadata
  const suites = extractSuites(structs, macros);

  // TODO: Extract callbacks
  const callbacks: SDKCallback[] = [];

  console.log(`  ✓ ${enums.length} enums, ${structs.length} structs, ${functions.length} functions, ${suites.length} suites, ${macros.length} macros, ${typedefs.length} typedefs`);

  return {
    filename,
    path: filePath,
    functions,
    structs,
    enums,
    macros,
    typedefs,
    suites,
    callbacks,
  };
}

// =============================================================================
// SCHEMA ASSEMBLY
// =============================================================================

/**
 * Assemble all parsed headers into complete SDK schema
 */
function assembleSchema(parsedHeaders: ParsedHeader[]): SDKSchema {
  const schema: SDKSchema = {
    version: '1.0.0',
    generated: new Date().toISOString(),
    sdkPath: SDK_PATH,
    stats: {
      headers: parsedHeaders.length,
      functions: 0,
      structs: 0,
      enums: 0,
      constants: 0,
      typedefs: 0,
      suites: 0,
      callbacks: 0,
      pixelFormats: 0,
      patterns: 0,
    },
    headers: {},
    functions: {},
    structs: {},
    enums: {},
    constants: {},
    typedefs: {},
    suites: {},
    callbacks: {},
    pixelFormats: {},
    gpuFrameworks: {},
    patterns: {},
    indices: {
      bySuite: {},
      byHeader: {},
      byCategory: {},
    },
  };

  // Process each header
  for (const header of parsedHeaders) {
    const category = HEADER_CATEGORIES[header.filename] || 'uncategorized';

    // Add header info
    schema.headers[header.filename] = {
      path: header.path,
      category,
      entities: {
        functions: header.functions.map((f) => f.name),
        structs: header.structs.map((s) => s.name),
        enums: header.enums.map((e) => e.name),
        constants: header.macros.filter((m) => m.isConstant).map((m) => m.name),
        typedefs: header.typedefs.map((t) => t.name),
      },
    };

    // Merge functions
    for (const func of header.functions) {
      schema.functions[func.name] = func;
      schema.stats.functions++;

      // Index by suite
      if (func.suite) {
        if (!schema.indices.bySuite[func.suite]) {
          schema.indices.bySuite[func.suite] = [];
        }
        schema.indices.bySuite[func.suite].push(func.name);
      }

      // Index by category
      if (func.category) {
        if (!schema.indices.byCategory[func.category]) {
          schema.indices.byCategory[func.category] = [];
        }
        schema.indices.byCategory[func.category].push(func.name);
      }
    }

    // Merge structs
    for (const struct of header.structs) {
      schema.structs[struct.name] = struct;
      schema.stats.structs++;

      if (struct.category) {
        if (!schema.indices.byCategory[struct.category]) {
          schema.indices.byCategory[struct.category] = [];
        }
        schema.indices.byCategory[struct.category].push(struct.name);
      }
    }

    // Merge enums
    for (const enumDef of header.enums) {
      schema.enums[enumDef.name] = enumDef;
      schema.stats.enums++;

      if (enumDef.category) {
        if (!schema.indices.byCategory[enumDef.category]) {
          schema.indices.byCategory[enumDef.category] = [];
        }
        schema.indices.byCategory[enumDef.category].push(enumDef.name);
      }
    }

    // Merge constants
    for (const macro of header.macros) {
      if (macro.isConstant) {
        schema.constants[macro.name] = macro;
        schema.stats.constants++;

        if (macro.category) {
          if (!schema.indices.byCategory[macro.category]) {
            schema.indices.byCategory[macro.category] = [];
          }
          schema.indices.byCategory[macro.category].push(macro.name);
        }
      }
    }

    // Merge typedefs
    for (const typedef of header.typedefs) {
      schema.typedefs[typedef.name] = typedef;
      schema.stats.typedefs++;
    }

    // Merge suites
    for (const suite of header.suites) {
      schema.suites[suite.name] = suite;
      schema.stats.suites++;
    }

    // Merge callbacks
    for (const callback of header.callbacks) {
      schema.callbacks[callback.name] = callback;
      schema.stats.callbacks++;
    }
  }

  return schema;
}

// =============================================================================
// TYPEDEF RESOLUTION PASS
// =============================================================================

/**
 * Resolve all typedefs in the schema
 */
function resolveAllTypedefs(schema: SDKSchema): void {
  console.log('\nResolving typedefs...');

  // Convert array to Map for resolveTypedef function
  const typedefArray = Object.values(schema.typedefs);
  const typedefMap = new Map<string, SDKTypedef>();
  for (const typedef of typedefArray) {
    typedefMap.set(typedef.name, typedef);
  }

  // Resolve each typedef
  for (const typedef of typedefArray) {
    const resolved = resolveTypedef(typedef.name, typedefMap);
    if (resolved) {
      typedef.resolvedType = resolved;
    }
  }

  console.log(`  ✓ Resolved ${Object.keys(schema.typedefs).length} typedefs`);
}

// =============================================================================
// SCHEMA OUTPUT
// =============================================================================

/**
 * Write schema files to disk
 */
function writeSchemaFiles(schema: SDKSchema): void {
  console.log('\nWriting schema files...');

  // Ensure output directory exists
  if (!fs.existsSync(SCHEMA_OUTPUT_DIR)) {
    fs.mkdirSync(SCHEMA_OUTPUT_DIR, { recursive: true });
  }

  // Write master schema
  const masterPath = path.join(SCHEMA_OUTPUT_DIR, 'sdk-schema.json');
  fs.writeFileSync(masterPath, JSON.stringify(schema, null, 2));
  console.log(`  ✓ ${masterPath} (${formatBytes(fs.statSync(masterPath).size)})`);

  // Write individual entity files
  const files = [
    { name: 'functions.json', data: schema.functions },
    { name: 'structs.json', data: schema.structs },
    { name: 'enums.json', data: schema.enums },
    { name: 'constants.json', data: schema.constants },
    { name: 'typedefs.json', data: schema.typedefs },
    { name: 'suites.json', data: schema.suites },
    { name: 'callbacks.json', data: schema.callbacks },
    { name: 'headers.json', data: schema.headers },
    { name: 'indices.json', data: schema.indices },
  ];

  for (const file of files) {
    const filePath = path.join(SCHEMA_OUTPUT_DIR, file.name);
    fs.writeFileSync(filePath, JSON.stringify(file.data, null, 2));
    console.log(`  ✓ ${file.name} (${formatBytes(fs.statSync(filePath).size)})`);
  }
}

// =============================================================================
// STATISTICS
// =============================================================================

/**
 * Print parsing statistics
 */
function printStatistics(schema: SDKSchema): void {
  console.log('\n' + '='.repeat(80));
  console.log('PARSING COMPLETE');
  console.log('='.repeat(80));
  console.log(`Headers parsed:       ${schema.stats.headers}`);
  console.log(`Functions extracted:  ${schema.stats.functions}`);
  console.log(`Structs extracted:    ${schema.stats.structs}`);
  console.log(`Enums extracted:      ${schema.stats.enums}`);
  console.log(`Constants extracted:  ${schema.stats.constants}`);
  console.log(`Typedefs extracted:   ${schema.stats.typedefs}`);
  console.log(`Suites extracted:     ${schema.stats.suites}`);
  console.log(`Callbacks extracted:  ${schema.stats.callbacks}`);
  console.log('='.repeat(80));

  // Category breakdown
  console.log('\nCategory Breakdown:');
  const categories = Object.keys(schema.indices.byCategory).sort();
  for (const category of categories) {
    const count = schema.indices.byCategory[category].length;
    console.log(`  ${category.padEnd(20)} ${count.toString().padStart(5)} entities`);
  }
}

/**
 * Format bytes for human reading
 */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// =============================================================================
// MAIN ENTRY POINT
// =============================================================================

export async function parseAllHeaders(): Promise<SDKSchema> {
  console.log('='.repeat(80));
  console.log('After Effects SDK Parser');
  console.log('='.repeat(80));
  console.log(`SDK Path: ${SDK_PATH}`);
  console.log(`Output Dir: ${SCHEMA_OUTPUT_DIR}`);
  console.log('='.repeat(80));

  // Verify SDK path exists
  if (!fs.existsSync(SDK_PATH)) {
    throw new Error(`SDK path not found: ${SDK_PATH}\nSet AE_SDK_PATH environment variable.`);
  }

  // Find all header files
  console.log('\nDiscovering header files...');
  const headerFiles = findHeaderFiles(SDK_PATH);
  console.log(`  ✓ Found ${headerFiles.length} header files`);

  // Parse each header
  console.log('\nParsing headers...');
  const parsedHeaders: ParsedHeader[] = [];

  for (const headerFile of headerFiles) {
    try {
      const parsed = parseHeaderFile(headerFile);
      parsedHeaders.push(parsed);
    } catch (err) {
      console.error(`  ✗ Error parsing ${path.basename(headerFile)}:`, err);
    }
  }

  // Assemble complete schema
  console.log('\nAssembling schema...');
  const schema = assembleSchema(parsedHeaders);

  // Resolve typedefs
  resolveAllTypedefs(schema);

  // Write output files
  writeSchemaFiles(schema);

  // Print statistics
  printStatistics(schema);

  return schema;
}

// Auto-run when executed directly
parseAllHeaders()
  .then(() => {
    console.log('\n✓ Schema generation complete!');
    process.exit(0);
  })
  .catch((err) => {
    console.error('\n✗ Error:', err);
    process.exit(1);
  });
