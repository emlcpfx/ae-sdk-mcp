# Suite Metadata Extractor

Extracts suite metadata from parsed After Effects SDK structs to create `SDKSuite` entities.

## Overview

Suites are the primary API mechanism in the After Effects SDK - they are struct collections of function pointers that plugins acquire at runtime. From 222 suite structs in the SDK, we extract approximately 80 unique suite versions with their complete metadata.

## Usage

```typescript
import { extractSuites } from './extractors/suites.js';

// Extract suites from parsed structs and macros
const suites = extractSuites(structs, macros);

// Access suite metadata
suites.forEach(suite => {
  console.log(`${suite.name} v${suite.version}`);
  console.log(`  Define: ${suite.defineName}`);
  console.log(`  Functions: ${suite.functions.length}`);
});
```

## What it Extracts

For each suite struct, the extractor produces:

1. **Suite Name & Version**: Parsed from struct name (e.g., `PF_GPUDeviceSuite1` → name: `PF_GPUDeviceSuite`, version: 1)
2. **Define Name**: Suite constant name (e.g., `kPFGPUDeviceSuite`)
3. **Version Constant**: Version identifier (e.g., `kPFGPUDeviceSuiteVersion1`)
4. **Function List**: All function pointer names in the suite
5. **Category**: Suite type (gpu, aegp, effect, aeio, drawbot, artisan)
6. **Header & Line**: Source location information

## Pattern Matching

The extractor understands these AE SDK patterns:

### Suite Struct
```c
typedef struct {
  SPAPI A_Err (*GetDeviceInfo)(PF_ContextH, A_u_long, PF_GPUDeviceInfo*);
  SPAPI A_Err (*GetDeviceTextureBounds)(PF_ContextH, ...);
} PF_GPUDeviceSuite1;
```

### Define Name
```c
#define kPFGPUDeviceSuite "PF GPU Device Suite"
```

### Version Constant
```c
#define kPFGPUDeviceSuiteVersion1 1
```

## Categories

Suites are automatically categorized:

- **effect**: `PF_*` suites for effect plugins
- **aegp**: `AEGP_*` suites for general plugins
- **gpu**: GPU-related suites (CUDA, OpenCL, Metal)
- **aeio**: `AEIO_*` suites for I/O plugins
- **drawbot**: Drawbot rendering suites
- **artisan**: Artisan API suites

## Helper Functions

### Group Suites by Name
```typescript
import { groupSuitesByName } from './extractors/suites.js';

const grouped = groupSuitesByName(suites);
// Map<string, SDKSuite[]> - all versions of each suite
```

### Get Latest Versions
```typescript
import { getLatestSuiteVersions } from './extractors/suites.js';

const latest = getLatestSuiteVersions(suites);
// Array of highest version for each suite
```

### Filter by Category
```typescript
import { getSuitesByCategory } from './extractors/suites.js';

const gpuSuites = getSuitesByCategory(suites, 'gpu');
// All GPU-related suites
```

### Get Statistics
```typescript
import { getSuiteStats } from './extractors/suites.js';

const stats = getSuiteStats(suites);
console.log(`Total: ${stats.total}`);
console.log(`Unique: ${stats.uniqueNames}`);
console.log(`Functions: ${stats.totalFunctions}`);
```

## Output Schema

Each `SDKSuite` object contains:

```typescript
interface SDKSuite {
  name: string;              // Base suite name (without version)
  header: string;            // Source header file
  line: number;              // Line number in header
  defineName: string;        // Suite constant (e.g., kPFGPUDeviceSuite)
  versionConstant: string;   // Version constant (e.g., kPFGPUDeviceSuiteVersion1)
  version: number;           // Version number
  description?: string;      // Suite description if available
  functions: string[];       // Function pointer names
  frozenIn?: string;         // SDK version where suite was frozen
  category?: string;         // Suite category
}
```

## Example Output

From `PF_GPUDeviceSuite1`:

```json
{
  "name": "PF_GPUDeviceSuite",
  "version": 1,
  "header": "PF_GPUDevice.h",
  "line": 42,
  "defineName": "kPFGPUDeviceSuite",
  "versionConstant": "kPFGPUDeviceSuiteVersion1",
  "category": "gpu",
  "functions": [
    "GetDeviceInfo",
    "GetDeviceTextureBounds",
    "GetDeviceFrameworkData"
  ]
}
```

## Testing

Run the test suite:
```bash
npx tsx parser/extractors/suites.test.ts
```

Run the example:
```bash
npx tsx parser/extractors/suites.example.ts
```

## Expected Results

- **Input**: 222 suite structs (from SDK headers)
- **Output**: ~80 unique suite objects (different versions counted separately)
- **Categories**: 6+ categories (effect, aegp, gpu, aeio, drawbot, artisan)
- **Functions**: 1500+ total function pointers across all suites
