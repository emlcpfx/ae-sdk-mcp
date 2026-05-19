/**
 * Example: Integrating Search Tools into an MCP Server
 * Shows how to use the search tools for various use cases
 */

import { SDKClient } from '../sdk-client.js';
import { SearchTools } from './search-tools.js';

// Initialize the SDK client and search tools
const client = new SDKClient();
const search = new SearchTools(client);

console.log('=== After Effects SDK Search Tools - Integration Examples ===\n');

// ============================================================================
// Example 1: Smart Search for Plugin Development
// ============================================================================
console.log('Example 1: Finding Layer-Related Functionality');
console.log('-----------------------------------------------');

const layerSearch = search.searchSDK('layer', {
  type: 'function',
  limit: 10
});

console.log(`Found ${layerSearch.totalResults} layer-related functions\n`);
console.log('Most relevant functions:');
layerSearch.results.slice(0, 5).forEach((result, i) => {
  const func = result.item;
  console.log(`${i + 1}. ${func.name}`);
  console.log(`   Suite: ${func.suite || 'N/A'}`);
  console.log(`   Returns: ${func.returnType}`);
  console.log(`   Relevance: ${(1 - result.score).toFixed(2)}`);
  console.log('');
});

// ============================================================================
// Example 2: Discovering GPU Capabilities
// ============================================================================
console.log('\nExample 2: GPU Framework Discovery');
console.log('----------------------------------');

const gpuSearch = search.searchSDK('gpu device', { limit: 20 });
console.log(`Found ${gpuSearch.totalResults} GPU-related entities\n`);

// Group by type
const gpuByType = {
  functions: gpuSearch.results.filter(r => r.item._type === 'function'),
  structs: gpuSearch.results.filter(r => r.item._type === 'struct'),
  enums: gpuSearch.results.filter(r => r.item._type === 'enum'),
  suites: gpuSearch.results.filter(r => r.item._type === 'suite'),
};

console.log('GPU Resources:');
console.log(`  Functions: ${gpuByType.functions.length}`);
console.log(`  Structs: ${gpuByType.structs.length}`);
console.log(`  Enums: ${gpuByType.enums.length}`);
console.log(`  Suites: ${gpuByType.suites.length}`);

// ============================================================================
// Example 3: Understanding Suite Dependencies
// ============================================================================
console.log('\n\nExample 3: Suite Dependency Analysis');
console.log('-------------------------------------');

const targetSuite = 'AEGP_LayerSuite';
const suiteStats = search.getSuiteStats(targetSuite);

if (suiteStats) {
  console.log(`Suite: ${suiteStats.name}`);
  console.log(`Version: ${suiteStats.version}`);
  console.log(`Category: ${suiteStats.category}`);
  console.log(`Function Count: ${suiteStats.functionCount}\n`);

  console.log('Dependencies:');
  console.log(`  Requires ${suiteStats.relatedStructs.length} struct types`);
  console.log(`  Uses ${suiteStats.relatedEnums.length} enum types`);

  if (suiteStats.relatedStructs.length > 0) {
    console.log('\n  Key structs used:');
    suiteStats.relatedStructs.slice(0, 5).forEach(struct => {
      console.log(`    - ${struct}`);
    });
  }

  console.log('\n  Sample functions:');
  suiteStats.functions.slice(0, 3).forEach(func => {
    console.log(`    ${func.name}()`);
    console.log(`      Returns: ${func.returnType}`);
    console.log(`      Parameters: ${func.parameterCount}`);
  });
}

// ============================================================================
// Example 4: Type Safety Analysis
// ============================================================================
console.log('\n\nExample 4: Type Usage Analysis');
console.log('-------------------------------');

const targetType = 'PF_InData';
const typeUsage = search.findFunctionsByParameterType(targetType);

console.log(`Type: ${targetType}`);
console.log(`Used by ${typeUsage.length} functions\n`);

console.log('Common usage patterns:');
typeUsage.slice(0, 5).forEach((usage, i) => {
  const paramNames = usage.parameters.map(p => p.name).join(', ');
  console.log(`${i + 1}. ${usage.function.name}`);
  console.log(`   Parameters: ${paramNames}`);
  console.log(`   Suite: ${usage.function.suite || 'standalone'}`);
});

// ============================================================================
// Example 5: SDK Category Overview
// ============================================================================
console.log('\n\nExample 5: SDK Category Analysis');
console.log('---------------------------------');

const stats = search.getSDKStats();

console.log('SDK Overview:');
console.log(`  Total Functions: ${stats.total.functions}`);
console.log(`  Total Structs: ${stats.total.structs}`);
console.log(`  Total Enums: ${stats.total.enums}`);
console.log(`  Total Suites: ${stats.total.suites}\n`);

console.log('Top 5 Categories by Entity Count:');
stats.topCategories.slice(0, 5).forEach((cat, i) => {
  console.log(`${i + 1}. ${cat.category}: ${cat.count} entities`);

  // Get detailed category stats
  if (cat.category !== 'suite') {
    const catStats = search.getCategoryStats(cat.category);
    console.log(`   Suites: ${catStats.suites}`);
  }
});

console.log('\nSDK Complexity Metrics:');
console.log(`  Average functions per suite: ${stats.averages.functionsPerSuite}`);
console.log(`  Average parameters per function: ${stats.averages.parametersPerFunction}`);
console.log(`  Average fields per struct: ${stats.averages.fieldsPerStruct}`);
console.log(`  Average values per enum: ${stats.averages.valuesPerEnum}`);

// ============================================================================
// Example 6: Finding Alternatives
// ============================================================================
console.log('\n\nExample 6: Finding Alternative Functions');
console.log('-----------------------------------------');

// Search for rendering functions
const renderSearch = search.searchSDK('render texture', {
  type: 'function',
  limit: 8
});

console.log('Functions for rendering textures:');
renderSearch.results.forEach((result, i) => {
  const func = result.item;
  console.log(`${i + 1}. ${func.name}`);
  console.log(`   Relevance: ${(1 - result.score).toFixed(3)}`);
  if (func.description) {
    console.log(`   Description: ${func.description.slice(0, 60)}...`);
  }
});

// ============================================================================
// Example 7: Cross-Reference Analysis
// ============================================================================
console.log('\n\nExample 7: Cross-Reference Analysis');
console.log('------------------------------------');

const targetStruct = 'A_FloatRect';
const structUsage = search.findFunctionsUsingStruct(targetStruct);
const fieldUsage = search.findStructFieldsByType(targetStruct);

console.log(`Analyzing struct: ${targetStruct}\n`);

console.log(`Used by ${structUsage.length} functions:`);
const returnUse = structUsage.filter(u => u.usage === 'return');
const paramUse = structUsage.filter(u => u.usage === 'parameter');
console.log(`  As return type: ${returnUse.length}`);
console.log(`  As parameter: ${paramUse.length}`);

console.log(`\nUsed in ${fieldUsage.length} struct fields`);
if (fieldUsage.length > 0) {
  console.log('  Sample structs using this type:');
  fieldUsage.slice(0, 3).forEach(field => {
    console.log(`    ${field.struct}.${field.field}`);
  });
}

// ============================================================================
// Example 8: Building a Function Selector
// ============================================================================
console.log('\n\nExample 8: Smart Function Selector');
console.log('-----------------------------------');

function findBestFunction(description: string, category?: string) {
  const results = search.searchSDK(description, {
    type: 'function',
    category,
    limit: 3,
    threshold: 0.3  // More strict matching
  });

  return results.results.map((r, i) => ({
    rank: i + 1,
    name: r.item.name,
    suite: r.item.suite,
    relevance: (1 - r.score).toFixed(3),
    returns: r.item.returnType,
    paramCount: r.item.parameters?.length || 0,
  }));
}

console.log('Query: "get composition time"');
const timeResults = findBestFunction('get composition time');
timeResults.forEach(result => {
  console.log(`\n${result.rank}. ${result.name}`);
  console.log(`   Suite: ${result.suite || 'N/A'}`);
  console.log(`   Returns: ${result.returns}`);
  console.log(`   Parameters: ${result.paramCount}`);
  console.log(`   Relevance: ${result.relevance}`);
});

// ============================================================================
// Example 9: Documentation Generator Helper
// ============================================================================
console.log('\n\nExample 9: Documentation Context Generator');
console.log('------------------------------------------');

function generateDocContext(entityName: string) {
  const related = search.getRelated(entityName);

  if (!related) {
    return null;
  }

  return {
    name: related.entity,
    type: related.type,
    dependencies: {
      functions: related.relatedFunctions.length,
      structs: related.relatedStructs.length,
      enums: related.relatedEnums.length,
      suites: related.relatedSuites.length,
    },
    examples: related.usageExamples.slice(0, 3),
    relatedEntities: [
      ...related.relatedFunctions.slice(0, 2),
      ...related.relatedStructs.slice(0, 2),
    ],
  };
}

const docContext = generateDocContext('AEGP_LayerSuite');
if (docContext) {
  console.log(`Entity: ${docContext.name} (${docContext.type})`);
  console.log('\nDependency Summary:');
  console.log(`  Functions: ${docContext.dependencies.functions}`);
  console.log(`  Structs: ${docContext.dependencies.structs}`);
  console.log(`  Enums: ${docContext.dependencies.enums}`);

  console.log('\nUsage Examples:');
  docContext.examples.forEach((ex, i) => {
    console.log(`  ${i + 1}. ${ex}`);
  });

  console.log('\nRelated Entities:');
  docContext.relatedEntities.forEach(entity => {
    console.log(`  - ${entity}`);
  });
}

console.log('\n\n=== Examples Complete ===\n');
