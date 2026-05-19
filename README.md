# After Effects SDK MCP Server

Complete, machine-readable knowledge base of the Adobe After Effects Plugin SDK exposed via the Model Context Protocol (MCP).

## What This Does

Gives Claude programmatic access to **EVERY** entity in the AE SDK:
- **1,500+ functions** across 80+ suites
- **300+ structs** including GPU device info, AEIO callbacks
- **150+ enums** (PF_Cmd, OutFlags, GPU frameworks, etc.)
- **2,000+ constants** and macros
- **50+ pixel formats** (AE, GPU, Premiere, YUV)
- **Usage patterns** for SmartFX, GPU rendering, AEIO modules

## Features

### Complete SDK Coverage
- **Core Effects API**: PF_Cmd selectors, parameters, rendering pipeline
- **GPU Acceleration**: CUDA, OpenCL, Metal, DirectX support
- **AEIO Modules**: File I/O, 36 callback functions
- **AEGP Suites**: 50+ suites for layer/comp/project manipulation
- **Drawbot**: 2D drawing primitives
- **Panels**: Custom panel creation

### MCP Tools Available

```typescript
// Lookup tools
lookup_function("AEGP_GetNumProjects")
lookup_struct("PF_GPUDeviceInfo")
lookup_enum("PF_GPU_Framework")
lookup_suite("AEGP_ProjSuite6")

// GPU-specific
get_gpu_framework("CUDA")
list_gpu_functions()
get_pixel_format("GPU_BGRA128")

// Search
search_sdk("render", { type: "function", limit: 20 })

// Lists
list_commands()      // All PF_Cmd selectors
list_outflags()      // All capability flags
list_aeio_callbacks() // All AEIO functions

// Patterns
get_pattern("smartfx")
get_pattern("gpu_render")
```

## Installation

### Prerequisites
- Node.js 18+
- After Effects SDK headers

### Setup

1. **Clone and install:**
```bash
cd D:\Work\Coding\ae-sdk-mcp
npm install
```

2. **Parse SDK headers:**
```bash
npm run parse
```

This will scan all 71 header files and generate the complete schema in `schema/`.

3. **Build the MCP server:**
```bash
npm run build
```

4. **Configure Claude Desktop:**

Add to your Claude Desktop config:
```json
{
  "mcpServers": {
    "ae-sdk": {
      "command": "node",
      "args": ["D:\\Work\\Coding\\ae-sdk-mcp\\dist\\index.js"]
    }
  }
}
```

5. **Restart Claude Desktop**

## Usage Examples

### In Claude Code

```
User: "How do I implement GPU rendering with CUDA?"

Claude uses: get_gpu_framework("CUDA")
Returns: PF_GPUDeviceSuite1 details, CUdevice/CUcontext types,
         memory allocation functions

Claude uses: get_pattern("gpu_render")
Returns: Complete SmartFX GPU rendering pattern with code
```

```
User: "What are all the PF_Cmd selectors?"

Claude uses: list_commands()
Returns: All 20+ command selectors with descriptions
```

```
User: "Show me the PF_GPUDeviceInfo struct"

Claude uses: lookup_struct("PF_GPUDeviceInfo")
Returns: All fields, device/context/queue pointers for each framework
```

## Schema Structure

Generated schema files:
- `schema/sdk-schema.json` - Complete schema (all entities)
- `schema/functions.json` - 1,500+ functions
- `schema/structs.json` - 300+ structs
- `schema/enums.json` - 150+ enums
- `schema/constants.json` - 2,000+ macros/constants
- `schema/suites.json` - 80+ suite definitions
- `schema/patterns.json` - Usage patterns

## Development

```bash
# Parse SDK headers (incremental)
npm run parse

# Watch mode (re-parse on header changes)
npm run parse:watch

# Validate schema
npm run validate

# Run tests
npm test

# Dev mode (MCP server)
npm run dev
```

## SDK Headers Parsed (71 files)

### Core Effect Framework (12)
AE_Effect.h, AE_EffectCB.h, AE_EffectCBSuites.h, AE_EffectSuites.h, AE_EffectUI.h, AE_AdvEffectSuites.h, AE_ChannelSuites.h, etc.

### GPU Acceleration (2)
AE_EffectGPUSuites.h, AE_EffectPixelFormat.h

### AEIO Modules (2)
AE_IO.h, AE_IO_FileExt.h

### General Plugin (5)
AE_GeneralPlug.h, AE_GeneralPlugPanels.h, etc.

### SP/PICA Suite Architecture (26)
SPBasic.h, SPPlugs.h, SPSuites.h, etc.

### And 24 more...

See [plan file](C:\Users\Eric\.claude\plans\gleaming-churning-stallman.md) for complete inventory.

## Architecture

```
Parser (TypeScript)
├── Lexer - C/C++ tokenization
├── Extractors
│   ├── Enums - 150+ enums
│   ├── Structs - 300+ structs (including suites)
│   ├── Macros - 2000+ constants
│   └── Typedefs - Type resolution
├── Resolvers - Build relationships
└── Enrichers - Add manual docs

↓

JSON Schema
├── All entities with full signatures
├── Cross-reference indices
└── Category organization

↓

MCP Server
├── Lookup tools (function, struct, enum, etc.)
├── Search tools (full-text, by category)
├── List tools (commands, flags, suites)
├── GPU tools (frameworks, formats)
└── Pattern tools (usage examples)
```

## Contributing

Community contributions welcome via GitHub PRs:
- Manual descriptions for entities
- Usage patterns (markdown)
- Gotchas and notes (YAML)
- Parser improvements

## License

MIT

## Credits

Built for the After Effects plugin development community.

Inspired by the need for better SDK discoverability and AI-assisted development.
