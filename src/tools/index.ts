/**
 * After Effects SDK MCP Tools
 *
 * Specialized tools for querying the After Effects SDK schema:
 * - GPU Tools: GPU framework queries, pixel formats
 * - Suite Tools: Suite organization and function lookup
 * - Enum Tools: Flag and command selector queries
 */

import { gpuTools } from "./gpu-tools.js";
import { suiteTools } from "./suite-tools.js";
import { enumTools } from "./enum-tools.js";

// Export all tool collections
export { gpuTools } from "./gpu-tools.js";
export { suiteTools } from "./suite-tools.js";
export { enumTools } from "./enum-tools.js";

// Export individual tools for direct access
export * from "./gpu-tools.js";
export * from "./suite-tools.js";
export * from "./enum-tools.js";

/**
 * All MCP tools combined
 */
export const allTools = [
  ...gpuTools,
  ...suiteTools,
  ...enumTools,
];

/**
 * Tool registry for easy lookup
 */
export const toolRegistry = {
  // GPU Tools
  gpu: {
    getFramework: gpuTools[0],
    listFunctions: gpuTools[1],
    getPixelFormat: gpuTools[2],
    listPixelFormats: gpuTools[3],
  },

  // Suite Tools
  suites: {
    listCategories: suiteTools[0],
    list: suiteTools[1],
    getFunctions: suiteTools[2],
    search: suiteTools[3],
  },

  // Enum Tools
  enums: {
    listOutFlags: enumTools[0],
    listOutFlags2: enumTools[1],
    getCommandInfo: enumTools[2],
    listCommands: enumTools[3],
    search: enumTools[4],
    getValues: enumTools[5],
  },
};

/**
 * Get all tool names
 */
export function getToolNames(): string[] {
  return allTools.map(tool => tool.name);
}

/**
 * Get tool by name
 */
export function getToolByName(name: string) {
  return allTools.find(tool => tool.name === name);
}

/**
 * Tool categories
 */
export const toolCategories = {
  gpu: {
    name: "GPU & Pixel Formats",
    description: "Query GPU frameworks, device functions, and pixel format information",
    tools: gpuTools.map(t => t.name),
  },
  suites: {
    name: "Suite Organization",
    description: "Browse and search suites, list functions, and explore suite categories",
    tools: suiteTools.map(t => t.name),
  },
  enums: {
    name: "Enums & Flags",
    description: "Query effect flags, command selectors, and enum values",
    tools: enumTools.map(t => t.name),
  },
};
