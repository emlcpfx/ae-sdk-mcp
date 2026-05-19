/**
 * Test file for Search Tools
 * Demonstrates usage of all search and statistics functions
 */

import { SDKClient } from '../sdk-client.js';
import { SearchTools } from './search-tools.js';

// Create instances
const client = new SDKClient();
const search = new SearchTools(client);

console.log('\n=== After Effects SDK Search Tools Demo ===\n');

// 1. Full-text search demo
console.log('1. FULL-TEXT SEARCH');
console.log('-------------------');
const searchResults = search.searchSDK('render', { limit: 5 });
console.log(`Search for "render": Found ${searchResults.totalResults} results (showing ${searchResults.results.length})`);
searchResults.results.forEach((result, i) => {
  console.log(`  ${i + 1}. [${result.item._type}] ${result.item.name} (score: ${result.score.toFixed(3)})`);
});

console.log('\n2. SEARCH BY TYPE - Functions only');
const funcResults = search.searchSDK('layer', { type: 'function', limit: 5 });
console.log(`Functions matching "layer": ${funcResults.totalResults} found`);
funcResults.results.slice(0, 3).forEach((result, i) => {
  console.log(`  ${i + 1}. ${result.item.name} - ${result.item.suite || 'standalone'}`);
});

console.log('\n3. SEARCH BY CATEGORY');
const categoryResults = search.searchSDK('draw', { category: 'drawbot', limit: 5 });
console.log(`Results in "drawbot" category: ${categoryResults.totalResults} found`);

console.log('\n4. SDK STATISTICS');
console.log('-----------------');
const stats = search.getSDKStats();
console.log('Total entities:');
console.log(`  Functions: ${stats.total.functions}`);
console.log(`  Structs: ${stats.total.structs}`);
console.log(`  Enums: ${stats.total.enums}`);
console.log(`  Suites: ${stats.total.suites}`);
console.log(`\nTop 5 Categories:`);
stats.topCategories.slice(0, 5).forEach((cat, i) => {
  console.log(`  ${i + 1}. ${cat.category}: ${cat.count} entities`);
});
console.log(`\nAverages:`);
console.log(`  Functions per suite: ${stats.averages.functionsPerSuite}`);
console.log(`  Parameters per function: ${stats.averages.parametersPerFunction}`);
console.log(`  Fields per struct: ${stats.averages.fieldsPerStruct}`);

console.log('\n5. SUITE STATISTICS');
console.log('-------------------');
const suiteStats = search.getSuiteStats('DRAWBOT_DrawbotSuite');
if (suiteStats) {
  console.log(`Suite: ${suiteStats.name}`);
  console.log(`  Category: ${suiteStats.category}`);
  console.log(`  Version: ${suiteStats.version}`);
  console.log(`  Functions: ${suiteStats.functionCount}`);
  console.log(`  First 3 functions:`);
  suiteStats.functions.slice(0, 3).forEach((f, i) => {
    console.log(`    ${i + 1}. ${f.name} (${f.parameterCount} params)`);
  });
  console.log(`  Related structs: ${suiteStats.relatedStructs.length}`);
  console.log(`  Related enums: ${suiteStats.relatedEnums.length}`);
}

console.log('\n6. CATEGORY STATISTICS');
console.log('----------------------');
const catStats = search.getCategoryStats('drawbot');
console.log(`Category: ${catStats.category}`);
console.log(`  Functions: ${catStats.functions}`);
console.log(`  Suites: ${catStats.suites}`);
console.log(`  Suite list: ${catStats.suiteList.slice(0, 3).join(', ')}...`);

console.log('\n7. RELATIONSHIP QUERIES');
console.log('------------------------');
const related = search.getRelated('DRAWBOT_DrawbotSuite');
if (related) {
  console.log(`Entity: ${related.entity} (${related.type})`);
  console.log(`  Related functions: ${related.relatedFunctions.length}`);
  console.log(`  Related structs: ${related.relatedStructs.length}`);
  console.log(`  Related enums: ${related.relatedEnums.length}`);
  console.log(`  First 3 usage examples:`);
  related.usageExamples.slice(0, 3).forEach((example, i) => {
    console.log(`    ${i + 1}. ${example}`);
  });
}

console.log('\n8. STRUCT USAGE QUERY');
console.log('---------------------');
const structUsage = search.findFunctionsUsingStruct('A_FloatRect');
console.log(`Functions using A_FloatRect: ${structUsage.length}`);
structUsage.slice(0, 3).forEach((usage, i) => {
  console.log(`  ${i + 1}. ${usage.function} - ${usage.usage}${usage.parameterName ? ` (${usage.parameterName})` : ''}`);
});

console.log('\n9. FIELD TYPE SEARCH');
console.log('--------------------');
const fieldSearch = search.findStructFieldsByType('A_long');
console.log(`Struct fields of type A_long: ${fieldSearch.length}`);
fieldSearch.slice(0, 3).forEach((field, i) => {
  console.log(`  ${i + 1}. ${field.struct}.${field.field} (pointer: ${field.isPointer}, array: ${field.isArray})`);
});

console.log('\n10. RETURN TYPE SEARCH');
console.log('----------------------');
const returnTypeResults = search.findFunctionsByReturnType('SPErr');
console.log(`Functions returning SPErr: ${returnTypeResults.length}`);
returnTypeResults.slice(0, 3).forEach((func, i) => {
  console.log(`  ${i + 1}. ${func.name} (suite: ${func.suite || 'standalone'})`);
});

console.log('\n11. PARAMETER TYPE SEARCH');
console.log('-------------------------');
const paramTypeResults = search.findFunctionsByParameterType('DRAWBOT_DrawRef');
console.log(`Functions with DRAWBOT_DrawRef parameter: ${paramTypeResults.length}`);
paramTypeResults.slice(0, 3).forEach((result, i) => {
  const paramNames = result.parameters.map(p => p.name).join(', ');
  console.log(`  ${i + 1}. ${result.function.name} (params: ${paramNames})`);
});

console.log('\n12. TYPE DEPENDENCIES');
console.log('---------------------');
const deps = search.getTypeDependencies('A_FloatRect');
if (deps) {
  console.log(`${deps.entity} depends on ${deps.dependencyCount} types:`);
  deps.dependencies.slice(0, 5).forEach((dep, i) => {
    console.log(`  ${i + 1}. ${dep}`);
  });
}

console.log('\n=== Demo Complete ===\n');
