# After Effects SDK MCP Tools

Specialized MCP tools for querying the After Effects SDK schema. These tools provide structured access to GPU frameworks, suites, enums, and more.

## Advanced Search and Statistics Tools

### Files

- **search-tools.ts** - Advanced search and statistics implementation
- **search-tools.test.ts** - Comprehensive demonstration and test file

### Features Overview

1. **Full-Text Fuzzy Search** - Search across all SDK entities with relevance ranking
2. **SDK Statistics** - Comprehensive statistics about the entire SDK
3. **Suite Statistics** - Detailed information about specific suites
4. **Category Statistics** - Statistics for all entities in a category
5. **Relationship Queries** - Find related entities for any SDK item
6. **Struct Usage Search** - Find functions that use specific structs
7. **Field Type Search** - Find struct fields by their type
8. **Advanced Type Queries** - Query by return type, parameter type, and dependencies

See the comprehensive documentation in the search tools section below.

## Tool Categories

### GPU Tools (`gpu-tools.ts`)

Query GPU frameworks, device functions, and pixel formats.

#### `get_gpu_framework`
Get all GPU device suite functions and related information for a specific framework.

```typescript
{
  framework: "CUDA" | "OpenCL" | "Metal" | "DirectX"
}
```

**Returns:**
- Framework enum value and description
- All GPU frameworks available
- Related suites and their functions
- GPU-related structs
- Summary statistics

**Example:**
```typescript
get_gpu_framework({ framework: "CUDA" })
```

#### `list_gpu_functions`
List all GPU-related functions across all frameworks and suites.

**Returns:**
- All GPU functions with signatures
- GPU suites
- Summary statistics

#### `get_pixel_format`
Get detailed information about a specific pixel format.

```typescript
{
  name: string  // e.g., "ARGB32", "GPU_BGRA128", "BGRA32"
}
```

**Returns:**
- Format name and value
- Description
- Category (AE, GPU, Premiere, YUV)
- Header file location

**Example:**
```typescript
get_pixel_format({ name: "GPU_BGRA128" })
```

#### `list_pixel_formats`
List all pixel formats, optionally filtered by category.

```typescript
{
  category?: "AE" | "GPU" | "Premiere" | "YUV"
}
```

**Returns:**
- All matching formats
- Grouped by category
- Summary counts

---

### Suite Tools (`suite-tools.ts`)

Browse and search suites, explore categories, and get function details.

#### `list_suite_categories`
List all suite categories with counts.

**Returns:**
- All categories (effect, aegp, gpu, aeio, drawbot, etc.)
- Suite count per category
- Suite names in each category

#### `list_suites`
List all suites, optionally filtered by category.

```typescript
{
  category?: string  // e.g., "effect", "aegp", "gpu"
}
```

**Returns:**
- Suite name, version, header
- Function count
- Grouped by category

**Example:**
```typescript
list_suites({ category: "gpu" })
```

#### `get_suite_functions`
Get all functions in a specific suite with full signatures.

```typescript
{
  suiteName: string  // e.g., "PF_EffectSuite", "AEGP_LayerSuite"
}
```

**Returns:**
- Suite metadata
- All functions with:
  - Full signatures
  - Parameters
  - Return types
  - Descriptions
- Summary (total functions, callbacks, undoable)

**Example:**
```typescript
get_suite_functions({ suiteName: "PF_EffectSuite" })
```

#### `search_suites`
Search for suites by name or function.

```typescript
{
  query: string,
  searchInFunctions?: boolean  // default: true
}
```

**Returns:**
- Matching suites
- Matched functions
- Whether match was in name or functions

---

### Enum Tools (`enum-tools.ts`)

Query effect flags, command selectors, and enum values.

#### `list_outflags`
List all PF_OutFlag values with descriptions.

**Returns:**
- All flags with bit values
- Descriptions
- Usage information
- Common flags examples

**Use Case:** Understanding which flags to set in PF_Cmd_GLOBAL_SETUP.

#### `list_outflags2`
List all PF_OutFlag2 values (extended flags).

**Returns:**
- All extended flags
- Modern capability flags
- Common examples (GPU rendering, threading, etc.)

#### `get_command_info`
Get detailed information about a specific PF_Cmd selector.

```typescript
{
  command: string  // e.g., "GLOBAL_SETUP", "RENDER", "ABOUT"
}
```

**Returns:**
- Command name and value
- Description
- Usage information
- Required parameters
- Timing information

**Example:**
```typescript
get_command_info({ command: "GLOBAL_SETUP" })
```

#### `list_commands`
List all PF_Cmd selector values (command entry points).

```typescript
{
  category?: "setup" | "render" | "params" | "ui" | "sequence" | "all"
}
```

**Returns:**
- All commands or filtered by category
- Grouped by category
- Required commands list

#### `search_enums`
Search for enums by name, value, or category.

```typescript
{
  query: string,
  category?: string  // e.g., "gpu", "pixelformat", "error"
}
```

**Returns:**
- Matching enums
- Matching values within enums
- Category information

#### `get_enum_values`
Get all values from a specific enum.

```typescript
{
  enumName: string  // e.g., "PF_OutFlag", "A_Err", "PF_Quality"
}
```

**Returns:**
- All enum values
- Numeric values
- Descriptions
- Header location

---

## Usage

### Import Tools

```typescript
import { allTools, toolRegistry } from "./tools/index.js";

// Use all tools
const tools = allTools;

// Use specific category
import { gpuTools } from "./tools/gpu-tools.js";
import { suiteTools } from "./tools/suite-tools.js";
import { enumTools } from "./tools/enum-tools.js";
```

### Register with MCP Server

```typescript
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { allTools } from "./tools/index.js";

const server = new Server({
  name: "ae-sdk-mcp",
  version: "1.0.0",
});

// Register all tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: allTools.map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    })),
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const tool = allTools.find(t => t.name === request.params.name);
  if (!tool) {
    throw new Error(`Tool not found: ${request.params.name}`);
  }

  const result = await tool.handler(request.params.arguments);
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
  };
});
```

## Tool Design Principles

1. **Rich Output**: Tools return comprehensive, structured data suitable for AI analysis
2. **Flexible Queries**: Support partial matches, case-insensitive search
3. **Helpful Errors**: When exact matches fail, suggest similar items
4. **Categorization**: Data organized by logical categories
5. **Performance**: Lazy-load schema files, cache in memory
6. **Type Safety**: Zod schemas for input validation

## Schema Files

Tools load data from `schema/` directory:

- `enums.json` - All enums (flags, commands, constants)
- `functions.json` - All functions with signatures
- `suites.json` - Suite definitions and function lists
- `structs.json` - Struct definitions
- `constants.json` - Constants and defines

## Common Use Cases

### Plugin Development

1. **Find required flags**:
   ```typescript
   list_outflags() // See all capability flags
   ```

2. **Understand command flow**:
   ```typescript
   list_commands({ category: "setup" })
   ```

3. **Explore GPU support**:
   ```typescript
   get_gpu_framework({ framework: "CUDA" })
   list_pixel_formats({ category: "GPU" })
   ```

4. **Find suite functions**:
   ```typescript
   list_suites({ category: "effect" })
   get_suite_functions({ suiteName: "PF_EffectSuite" })
   ```

### API Discovery

1. **Search capabilities**:
   ```typescript
   search_enums({ query: "GPU" })
   search_suites({ query: "render" })
   ```

2. **Browse by category**:
   ```typescript
   list_suite_categories()
   list_suites({ category: "aegp" })
   ```

## Future Enhancements

Potential additions:
- `struct-tools.ts` - Query struct fields and layouts
- `constant-tools.ts` - Search defines and constants
- `header-tools.ts` - Group by header file
- `version-tools.ts` - Compare SDK versions
