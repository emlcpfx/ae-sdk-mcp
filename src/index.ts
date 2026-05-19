#!/usr/bin/env node

/**
 * After Effects SDK MCP Server
 * Model Context Protocol server for After Effects SDK documentation
 * Provides comprehensive access to all SDK entities: functions, structs, enums, suites, etc.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { SDKClient } from './sdk-client.js';

// Initialize SDK client
let client: SDKClient;
try {
  client = new SDKClient();
  const stats = client.getStats();
  console.error(`AE SDK loaded: ${stats.functions} functions, ${stats.structs} structs, ${stats.enums} enums, ${stats.suites} suites`);
} catch (error) {
  console.error('Failed to initialize SDK client:', error);
  process.exit(1);
}

// Create MCP server
const server = new McpServer({
  name: 'ae-sdk-mcp',
  version: '1.0.0',
  description: 'After Effects SDK Knowledge Base - Complete SDK documentation access',
});

// ============================================================
// LOOKUP TOOLS - Get specific entities by name
// ============================================================

server.tool(
  'lookup_function',
  'Get detailed information about a specific SDK function by name. Returns signature, parameters, return type, suite, and usage details.',
  {
    name: z.string().describe('Function name (e.g., "DRAWBOT_DrawbotSuite::GetSupplier" or "PF_Cmd_GLOBAL_SETUP")'),
  },
  async ({ name }) => {
    try {
      const func = client.getFunction(name);
      if (!func) {
        return {
          content: [{ type: 'text', text: `Function "${name}" not found. Use search_sdk to find similar functions.` }],
          isError: true,
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(func, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'lookup_struct',
  'Get detailed information about a specific SDK struct/type by name. Returns all fields, types, and layout information.',
  {
    name: z.string().describe('Struct name (e.g., "PF_InData", "PF_ParamDef", "A_FloatRect")'),
  },
  async ({ name }) => {
    try {
      const struct = client.getStruct(name);
      if (!struct) {
        return {
          content: [{ type: 'text', text: `Struct "${name}" not found. Use search_sdk to find similar structs.` }],
          isError: true,
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(struct, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'lookup_enum',
  'Get detailed information about a specific SDK enum by name. Returns all possible values and their meanings.',
  {
    name: z.string().describe('Enum name (e.g., "PF_Cmd", "PF_Quality", "A_Err")'),
  },
  async ({ name }) => {
    try {
      const enumDef = client.getEnum(name);
      if (!enumDef) {
        return {
          content: [{ type: 'text', text: `Enum "${name}" not found. Use search_sdk to find similar enums.` }],
          isError: true,
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(enumDef, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'lookup_suite',
  'Get detailed information about a specific SDK suite by name. Returns all functions in the suite and version information.',
  {
    name: z.string().describe('Suite name (e.g., "DRAWBOT_DrawbotSuite", "PF_EffectSuite", "AEGP_CompSuite")'),
  },
  async ({ name }) => {
    try {
      const suite = client.getSuite(name);
      if (!suite) {
        return {
          content: [{ type: 'text', text: `Suite "${name}" not found. Use search_sdk to find similar suites.` }],
          isError: true,
        };
      }

      // Also get the functions in this suite
      const functions = client.getSuiteFunctions(name);

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            ...suite,
            functionDetails: functions,
          }, null, 2)
        }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'lookup_constant',
  'Get information about a specific SDK constant by name.',
  {
    name: z.string().describe('Constant name (e.g., "PF_MAX_PARAM_NAME_LEN", "PF_WORLD_ALIGNMENT")'),
  },
  async ({ name }) => {
    try {
      const constant = client.getConstant(name);
      if (!constant) {
        return {
          content: [{ type: 'text', text: `Constant "${name}" not found.` }],
          isError: true,
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(constant, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'lookup_typedef',
  'Get information about a specific SDK typedef by name.',
  {
    name: z.string().describe('Typedef name (e.g., "PF_PixelPtr", "AEGP_StreamRefH")'),
  },
  async ({ name }) => {
    try {
      const typedef = client.getTypedef(name);
      if (!typedef) {
        return {
          content: [{ type: 'text', text: `Typedef "${name}" not found.` }],
          isError: true,
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(typedef, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'lookup_callback',
  'Get information about a specific SDK callback function type by name.',
  {
    name: z.string().describe('Callback name (e.g., "PF_IterateFunc", "AEGP_MemoryFreeBatchFunc")'),
  },
  async ({ name }) => {
    try {
      const callback = client.getCallback(name);
      if (!callback) {
        return {
          content: [{ type: 'text', text: `Callback "${name}" not found.` }],
          isError: true,
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(callback, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

// ============================================================
// SEARCH TOOLS - Find entities by query
// ============================================================

server.tool(
  'search_sdk',
  'Full-text search across all SDK entities (functions, structs, enums, suites). Returns best matches from all categories.',
  {
    query: z.string().describe('Search query (e.g., "render", "color", "GPU", "composition")'),
    limit: z.number().optional().default(10).describe('Maximum number of results per category'),
  },
  async ({ query, limit }) => {
    try {
      const results = client.search(query, limit);

      const response = {
        query,
        results: {
          functions: results.functions.map(f => ({
            name: f.name,
            suite: f.suite,
            description: f.description,
            returnType: f.returnType,
            category: f.category,
          })),
          structs: results.structs.map(s => ({
            name: s.name,
            header: s.header,
            description: s.description,
            fieldCount: s.fields.length,
          })),
          enums: results.enums.map(e => ({
            name: e.name,
            header: e.header,
            description: e.description,
            valueCount: e.values.length,
          })),
          suites: results.suites.map(s => ({
            name: s.name,
            category: s.category,
            version: s.version,
            functionCount: s.functions.length,
          })),
        },
        totals: {
          functions: results.functions.length,
          structs: results.structs.length,
          enums: results.enums.length,
          suites: results.suites.length,
        },
      };

      return {
        content: [{ type: 'text', text: JSON.stringify(response, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'search_functions',
  'Search specifically for SDK functions. More detailed than general search.',
  {
    query: z.string().describe('Search query for functions'),
    limit: z.number().optional().default(20).describe('Maximum number of results'),
  },
  async ({ query, limit }) => {
    try {
      const functions = client.searchFunctions(query, limit);
      return {
        content: [{ type: 'text', text: JSON.stringify(functions, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

// ============================================================
// LIST TOOLS - Browse entities by category/type
// ============================================================

server.tool(
  'list_functions',
  'List all SDK functions, optionally filtered by suite name. Use this to see all available functions.',
  {
    suite: z.string().optional().describe('Filter by suite name (e.g., "DRAWBOT_DrawbotSuite", "PF_EffectSuite")'),
    limit: z.number().optional().default(100).describe('Maximum number of functions to return'),
  },
  async ({ suite, limit }) => {
    try {
      const functions = client.listFunctions(suite, limit);
      const summary = functions.map(f => ({
        name: f.name,
        suite: f.suite,
        returnType: f.returnType,
        paramCount: f.parameters.length,
        description: f.description,
        category: f.category,
      }));

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            count: functions.length,
            suite: suite || 'all',
            functions: summary,
          }, null, 2)
        }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'list_suites',
  'List all SDK suites, optionally filtered by category. Shows available API suites and their versions.',
  {
    category: z.string().optional().describe('Filter by category (e.g., "drawbot", "effect", "aegp")'),
  },
  async ({ category }) => {
    try {
      const suites = client.listSuites(category);
      const summary = suites.map(s => ({
        name: s.name,
        category: s.category,
        version: s.version,
        functionCount: s.functions.length,
        header: s.header,
      }));

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            count: suites.length,
            category: category || 'all',
            suites: summary,
          }, null, 2)
        }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'list_categories',
  'List all available categories in the SDK. Use this to discover what areas of the SDK are available.',
  {},
  async () => {
    try {
      const categories = client.getCategories();
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            count: categories.length,
            categories,
          }, null, 2)
        }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'list_by_category',
  'List all functions in a specific category (e.g., "gpu", "effect", "suite", "command").',
  {
    category: z.string().describe('Category name'),
  },
  async ({ category }) => {
    try {
      const functions = client.listByCategory(category);
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            category,
            count: functions.length,
            functions: functions.map(f => ({
              name: f.name,
              suite: f.suite,
              description: f.description,
            })),
          }, null, 2)
        }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'list_constants',
  'List all SDK constants, optionally filtered by header file.',
  {
    header: z.string().optional().describe('Filter by header file (e.g., "AE_Effect.h", "AEGP_SuiteHandler.h")'),
  },
  async ({ header }) => {
    try {
      const constants = client.listConstants(header);
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            count: constants.length,
            header: header || 'all',
            constants,
          }, null, 2)
        }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'list_typedefs',
  'List all SDK typedefs (type aliases).',
  {},
  async () => {
    try {
      const typedefs = client.listTypedefs();
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            count: typedefs.length,
            typedefs,
          }, null, 2)
        }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  'list_callbacks',
  'List all SDK callback function types.',
  {},
  async () => {
    try {
      const callbacks = client.listCallbacks();
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            count: callbacks.length,
            callbacks: callbacks.map(c => ({
              name: c.name,
              returnType: c.returnType,
              paramCount: c.parameters.length,
              typedef: c.typedef,
            })),
          }, null, 2)
        }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

// ============================================================
// INFO TOOLS - Get SDK statistics and metadata
// ============================================================

server.tool(
  'sdk_stats',
  'Get comprehensive statistics about the loaded SDK schemas. Shows counts of all entity types.',
  {},
  async () => {
    try {
      const stats = client.getStats();
      return {
        content: [{ type: 'text', text: JSON.stringify(stats, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

// ============================================================
// START SERVER
// ============================================================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('After Effects SDK MCP server started');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
