# Search Tools - Quick Start Guide

## Installation & Setup

```bash
cd D:\Work\Coding\ae-sdk-mcp
npm install
npm run build
```

## Basic Usage

```typescript
import { SDKClient } from '../sdk-client.js';
import { SearchTools } from './search-tools.js';

// Initialize
const client = new SDKClient();
const search = new SearchTools(client);
```

## Common Tasks

### 1. Search for Functions

```typescript
// Find render-related functions
const results = search.searchSDK('render', {
  type: 'function',
  limit: 10
});

results.results.forEach(r => {
  console.log(r.item.name);        // Function name
  console.log(r.item.suite);       // Suite name
  console.log(r.score);            // Relevance score (lower = better)
});
```

### 2. Get SDK Overview

```typescript
const stats = search.getSDKStats();

console.log(`Functions: ${stats.total.functions}`);
console.log(`Structs: ${stats.total.structs}`);
console.log(`Enums: ${stats.total.enums}`);
console.log(`Suites: ${stats.total.suites}`);

// Top categories
stats.topCategories.forEach(cat => {
  console.log(`${cat.category}: ${cat.count} entities`);
});
```

### 3. Explore a Suite

```typescript
const suite = search.getSuiteStats('AEGP_LayerSuite');

console.log(`${suite.name} (v${suite.version})`);
console.log(`Functions: ${suite.functionCount}`);
console.log(`Related structs: ${suite.relatedStructs.length}`);

suite.functions.forEach(f => {
  console.log(`  ${f.name} - ${f.returnType}`);
});
```

### 4. Find Related Entities

```typescript
const related = search.getRelated('A_FloatRect');

console.log('Functions using this struct:');
related.relatedFunctions.forEach(f => console.log(`  ${f}`));

console.log('Related types:');
related.relatedStructs.forEach(s => console.log(`  ${s}`));
```

### 5. Type Queries

```typescript
// Find functions returning A_Err
const errFuncs = search.findFunctionsByReturnType('A_Err');
console.log(`${errFuncs.length} functions return A_Err`);

// Find functions using PF_InData
const usage = search.findFunctionsByParameterType('PF_InData');
usage.forEach(u => {
  console.log(`${u.function.name} uses ${u.parameters.length} PF_InData params`);
});

// Find struct fields of type A_long
const fields = search.findStructFieldsByType('A_long');
fields.forEach(f => {
  console.log(`${f.struct}.${f.field}`);
});
```

## Search Options

```typescript
searchSDK(query: string, options?: {
  type?: 'function' | 'struct' | 'enum' | 'suite' | 'all',
  category?: string,
  limit?: number,        // Default: 20
  threshold?: number     // Default: 0.4 (0.0-1.0, lower = stricter)
})
```

### Search Examples

```typescript
// Search everything (default)
search.searchSDK('render');

// Search only structs
search.searchSDK('rect', { type: 'struct' });

// Search in specific category
search.searchSDK('draw', { category: 'drawbot' });

// More strict matching
search.searchSDK('AEGP', { threshold: 0.2 });

// More results
search.searchSDK('layer', { limit: 50 });
```

## Running Examples

```bash
# Run comprehensive demo
npx tsx src/tools/search-tools.test.ts

# Run integration examples
npx tsx src/tools/search-tools-example.ts
```

## Output Example

```
Search for "render": Found 20 results

1. [function] AEGP_RenderTexture (score: 0.005)
   Suite: AEGP_CanvasSuite8
   Returns: A_Err
   Parameters: 5

2. [struct] AEGP_RenderOptions (score: 0.012)
   Fields: 8
   Header: AEGP_RenderSuite.h

3. [suite] AEGP_RenderQueueSuite (score: 0.018)
   Functions: 15
   Category: aegp
```

## Common Patterns

### Find GPU Functions
```typescript
const gpuResults = search.searchSDK('gpu device', {
  type: 'function'
});
```

### Analyze Category
```typescript
const catStats = search.getCategoryStats('effect');
console.log(`${catStats.suites} suites in effect category`);
console.log(`${catStats.functions} total functions`);
```

### Cross-Reference
```typescript
const usage = search.findFunctionsUsingStruct('A_FloatRect');
const returnType = usage.filter(u => u.usage === 'return');
const paramType = usage.filter(u => u.usage === 'parameter');
```

### Build Documentation
```typescript
const entity = 'AEGP_LayerSuite';
const related = search.getRelated(entity);

console.log(`# ${entity}\n`);
console.log(`Type: ${related.type}\n`);
console.log('## Functions\n');
related.relatedFunctions.forEach(f => {
  console.log(`- ${f}`);
});
```

## Performance Tips

1. **Cache Results**: Store frequently used queries
2. **Use Specific Types**: Filter by type for faster searches
3. **Adjust Threshold**: Lower threshold = fewer but better matches
4. **Limit Results**: Use reasonable limits (10-50)

## Troubleshooting

### "Cannot find module" error
```bash
npm run build
```

### Search returns too many results
```typescript
// Make search more strict
search.searchSDK(query, { threshold: 0.2 })
```

### Need more results
```typescript
// Increase limit and relax threshold
search.searchSDK(query, { limit: 100, threshold: 0.6 })
```

## API Cheat Sheet

| Method | Purpose | Returns |
|--------|---------|---------|
| `searchSDK()` | Full-text search | SearchResults |
| `getSDKStats()` | SDK overview | SDKStats |
| `getSuiteStats()` | Suite details | SuiteStats |
| `getCategoryStats()` | Category info | CategoryStats |
| `getRelated()` | Find relationships | RelatedEntities |
| `findFunctionsUsingStruct()` | Struct usage | UsageInfo[] |
| `findStructFieldsByType()` | Field search | FieldInfo[] |
| `findFunctionsByReturnType()` | By return type | FunctionDef[] |
| `findFunctionsByParameterType()` | By param type | FunctionDefWithParams[] |
| `getTypeDependencies()` | Type deps | DependencyInfo |

## Next Steps

- Read full documentation in `SEARCH_TOOLS_SUMMARY.md`
- Explore `search-tools.test.ts` for all features
- Review `search-tools-example.ts` for integration patterns
- Check TypeScript definitions for complete API

## Questions?

See the comprehensive documentation:
- `search-tools.ts` - Full implementation with comments
- `SEARCH_TOOLS_SUMMARY.md` - Complete feature list
- `search-tools-example.ts` - 9 practical examples
