# After Effects SDK MCP Server - Usage Guide

## 🚀 Quick Start

### For Claude Desktop

1. **Build the server** (already done):
   ```bash
   npm run build
   ```

2. **Add to Claude Desktop config**:

   On Windows: `%APPDATA%\Claude\claude_desktop_config.json`

   On macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`

   ```json
   {
     "mcpServers": {
       "ae-sdk": {
         "command": "node",
         "args": ["D:\\Work\\Coding\\ae-sdk-mcp\\dist\\src\\index.js"]
       }
     }
   }
   ```

3. **Restart Claude Desktop**

4. **Start using it!** Claude now has access to the complete AE SDK through 17+ tools.

---

## 📚 Available Tools (17 Total)

### 🔍 **Lookup Tools** - Get exact entities

| Tool | Description | Example |
|------|-------------|---------|
| `lookup_function` | Get function details by name | `lookup_function("AEGP_GetNumLayers")` |
| `lookup_struct` | Get struct with all fields | `lookup_struct("PF_InData")` |
| `lookup_enum` | Get enum with all values | `lookup_enum("PF_Cmd")` |
| `lookup_suite` | Get suite with all functions | `lookup_suite("PF_GPUDeviceSuite1")` |
| `lookup_constant` | Get constant value | `lookup_constant("PF_MAX_PARAM_DESCRIPTION_LEN")` |
| `lookup_typedef` | Get typedef details | `lookup_typedef("PF_Err")` |

### 🔎 **Search Tools** - Find entities

| Tool | Description | Example |
|------|-------------|---------|
| `search_sdk` | Full-text search across everything | `search_sdk("gpu device", {type: "function"})` |
| `search_functions` | Search just functions | `search_functions("iterate")` |

### 📋 **List Tools** - Browse collections

| Tool | Description | Example |
|------|-------------|---------|
| `list_functions` | List all functions | `list_functions({suite: "PF_GPUDeviceSuite1"})` |
| `list_suites` | List all suites | `list_suites({category: "gpu"})` |
| `list_categories` | List all categories | `list_categories()` |
| `list_by_category` | List entities in category | `list_by_category("gpu")` |
| `list_constants` | List constants | `list_constants({header: "AE_Effect.h"})` |

### 🎮 **GPU-Specific Tools**

| Tool | Description | Example |
|------|-------------|---------|
| `get_gpu_framework` | Get GPU framework details | `get_gpu_framework("CUDA")` |
| `list_gpu_functions` | All GPU functions | `list_gpu_functions()` |
| `get_pixel_format` | Pixel format details | `get_pixel_format("GPU_BGRA128")` |
| `list_pixel_formats` | All pixel formats | `list_pixel_formats({category: "GPU"})` |

### 🔢 **Enum Tools**

| Tool | Description | Example |
|------|-------------|---------|
| `list_outflags` | All PF_OutFlag values | `list_outflags()` |
| `list_outflags2` | All PF_OutFlag2 values | `list_outflags2()` |
| `get_command_info` | PF_Cmd selector details | `get_command_info("PF_Cmd_RENDER")` |
| `list_commands` | All PF_Cmd selectors | `list_commands()` |

### 📊 **Statistics Tools**

| Tool | Description | Example |
|------|-------------|---------|
| `sdk_stats` | SDK overview statistics | `sdk_stats()` |
| `get_suite_stats` | Suite-specific stats | `get_suite_stats("AEGP_LayerSuite9")` |

---

## 💡 Example Usage Scenarios

### **Scenario 1: Learning GPU Rendering**

**You:** "How do I implement GPU rendering with CUDA in After Effects?"

**Claude uses:**
1. `get_gpu_framework("CUDA")` - Gets all CUDA-related functions
2. `lookup_suite("PF_GPUDeviceSuite1")` - Gets device management functions
3. `get_pixel_format("GPU_BGRA128")` - Gets pixel format details
4. Provides complete implementation guide with actual SDK functions

### **Scenario 2: Debugging a Plugin**

**You:** "My plugin crashes during PF_Cmd_RENDER, what parameters are available?"

**Claude uses:**
1. `get_command_info("PF_Cmd_RENDER")` - Gets command details
2. `lookup_struct("PF_InData")` - Shows input parameters
3. `lookup_struct("PF_OutData")` - Shows output parameters
4. `search_functions("render")` - Finds related rendering functions
5. Provides debugging checklist with exact struct fields to check

### **Scenario 3: Implementing a New Effect**

**You:** "I want to create a SmartFX effect with custom parameters"

**Claude uses:**
1. `list_outflags()` - Shows all capability flags including PF_OutFlag_I_AM_SMART
2. `search_functions("param")` - Finds parameter suite functions
3. `lookup_suite("PF_ParamUtilsSuite3")` - Gets parameter utilities
4. `get_command_info("PF_Cmd_PARAMS_SETUP")` - Shows parameter setup
5. Provides complete SmartFX template with proper flags and parameters

### **Scenario 4: Understanding AEIO**

**You:** "How do I write a custom file format plugin?"

**Claude uses:**
1. `search_sdk("aeio", {type: "function"})` - Finds all AEIO functions
2. `lookup_struct("AEIO_FunctionBlock4")` - Shows all 36 callbacks
3. `list_suites({category: "aeio"})` - Lists AEIO-related suites
4. Provides file format plugin structure with required callbacks

---

## 🎯 What Makes This Powerful

### **Complete SDK Coverage**
- **3,342 functions** - Every suite function with full signatures
- **222 suites** - All AEGP, Effect, GPU, AEIO, Drawbot suites
- **427 structs** - Every data structure with field details
- **179 enums** - All command selectors, flags, frameworks
- **563 constants** - Limits, versions, magic numbers

### **Smart Search**
- Fuzzy matching - finds "gpu device" even if you type "gpudev"
- Relevance ranking - most useful results first
- Category filtering - search just GPU functions, or just structs
- Cross-referencing - finds related types automatically

### **Nested Understanding**
- Handles complex function pointers like `PF_Err (*pix_fn)(void* refcon, A_long x, A_long y, PF_Pixel* in, PF_Pixel* out)`
- Resolves typedef chains: `PF_Err` → `A_long` → `long`
- Shows parameter direction: `>>` (input), `<<` (output), `<>` (in/out)

---

## 🔧 Advanced Usage

### **For Claude Code**

The MCP server can be used in Claude Code terminal sessions. Claude can:
- Look up SDK functions while writing code
- Verify struct field names and types
- Check enum values for flags
- Find the right suite for a task
- Debug by checking parameter directions

### **For Other MCP Clients**

Any MCP-compatible client can use this server:
- Cursor
- Zed
- Custom tools built with MCP SDK
- CI/CD pipelines needing SDK validation

---

## 📊 What You Get

**Schema Files** (3.8 MB total):
- `functions.json` - 965 KB - All 3,342 functions
- `structs.json` - 1.1 MB - All 427 structs
- `suites.json` - 62 KB - All 222 suites
- `enums.json` - 263 KB - All 179 enums
- `constants.json` - 551 KB - All 563 constants
- Plus: typedefs, callbacks, indices

**Extracted from 66 SDK headers:**
- Core Effect Framework (12 headers)
- GPU Acceleration (2 headers)
- AEIO Modules (2 headers)
- General Plugin Framework (5 headers)
- SP/PICA Suite Architecture (26 headers)
- And more...

---

## 🚨 Common Issues

**Server not appearing in Claude Desktop?**
- Check the config file path is correct
- Ensure the path uses double backslashes on Windows: `D:\\Work\\...`
- Restart Claude Desktop completely
- Check Claude Desktop logs: `%APPDATA%\Claude\logs\`

**"Schema file not found" error?**
- Make sure you ran `npm run parse` to generate schemas
- Check that `D:\Work\Coding\ae-sdk-mcp\schema\` has JSON files
- Verify the build succeeded: `npm run build`

**No results from search?**
- Try broader terms: "render" instead of "PF_Cmd_RENDER"
- Use `search_sdk` first, then `lookup_*` for exact matches
- Check category filter - you might be filtering out results

---

## 🎓 Learning Resources

**Want to understand the SDK better?**
- Use `sdk_stats()` to see the overview
- Use `list_categories()` to see what's available
- Use `search_sdk` with broad terms to explore
- Use `get_suite_stats` to understand specific suites

**Building your first plugin?**
- Ask Claude: "Show me a minimal After Effects plugin"
- Ask Claude: "How do I set up PF_OutFlags for SmartFX?"
- Ask Claude: "What parameters are in PF_InData?"

---

## 🔮 Future Enhancements

**Coming soon:**
- Usage patterns and code examples
- Manual enrichment from AE_DOCS
- Callback function extraction
- Standalone function declarations
- More pixel format details

**Want to contribute?**
- Submit descriptions for functions/structs/enums
- Add usage patterns and gotchas
- Improve parser accuracy
- Add more specialized tools

---

## 💪 What This Enables

You can now ask Claude things like:
- "How do I implement MFR (Multi-Frame Rendering)?"
- "What's the difference between PF_OutFlag and PF_OutFlag2?"
- "Show me all GPU device management functions"
- "What parameters does AEGP_GetNumLayers take?"
- "How do I use the iterate suite for pixel processing?"
- "What's the proper way to handle custom parameters?"

And Claude will give you **exact SDK function signatures, struct definitions, and implementation guidance** based on the actual SDK!

🎉 **Welcome to AI-assisted After Effects plugin development!**
