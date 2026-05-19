import { z } from "zod";
import * as fs from "fs/promises";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Schema directory path
const SCHEMA_DIR = path.resolve(__dirname, "../../schema");

// Lazy loaded schema data
let suitesCache: any = null;
let functionsCache: any = null;

async function loadSuites() {
  if (!suitesCache) {
    const data = await fs.readFile(path.join(SCHEMA_DIR, "suites.json"), "utf-8");
    suitesCache = JSON.parse(data);
  }
  return suitesCache;
}

async function loadFunctions() {
  if (!functionsCache) {
    const data = await fs.readFile(path.join(SCHEMA_DIR, "functions.json"), "utf-8");
    functionsCache = JSON.parse(data);
  }
  return functionsCache;
}

/**
 * List all suite categories
 */
export const listSuiteCategoresTool = {
  name: "list_suite_categories",
  description: "List all suite categories (effect, aegp, gpu, aeio, drawbot, etc.)",
  inputSchema: z.object({}),
  handler: async () => {
    const suites = await loadSuites();

    const categories = new Map<string, number>();
    const suitesByCategory = new Map<string, string[]>();

    Object.entries(suites).forEach(([key, suite]: [string, any]) => {
      const category = suite.category || "uncategorized";
      categories.set(category, (categories.get(category) || 0) + 1);

      if (!suitesByCategory.has(category)) {
        suitesByCategory.set(category, []);
      }
      suitesByCategory.get(category)?.push(suite.name);
    });

    return {
      categories: Array.from(categories.entries()).map(([name, count]) => ({
        name,
        count,
        suites: suitesByCategory.get(name) || [],
      })),
      totalCategories: categories.size,
      totalSuites: Object.keys(suites).length,
    };
  },
};

/**
 * List all suites with optional category filter
 */
export const listSuitesTool = {
  name: "list_suites",
  description: "List all suites, optionally filtered by category. Returns suite name, version, header file, and function count.",
  inputSchema: z.object({
    category: z.string().optional().describe("Optional category filter (e.g., 'effect', 'aegp', 'gpu', 'drawbot')"),
  }),
  handler: async (args: { category?: string }) => {
    const suites = await loadSuites();

    let suitesArray = Object.entries(suites).map(([key, suite]: [string, any]) => ({
      name: suite.name,
      category: suite.category || "uncategorized",
      header: suite.header,
      version: suite.version,
      versionConstant: suite.versionConstant,
      defineName: suite.defineName,
      functionCount: suite.functions?.length || 0,
      functions: suite.functions || [],
    }));

    // Filter by category if specified
    if (args.category) {
      suitesArray = suitesArray.filter(
        (suite) => suite.category.toLowerCase() === args.category?.toLowerCase()
      );
    }

    // Group by category
    const byCategory = suitesArray.reduce((acc: any, suite) => {
      if (!acc[suite.category]) {
        acc[suite.category] = [];
      }
      acc[suite.category].push(suite);
      return acc;
    }, {});

    return {
      filterApplied: args.category || "none",
      totalSuites: suitesArray.length,
      suites: suitesArray,
      byCategory,
      summary: Object.entries(byCategory).map(([category, suites]: [string, any]) => ({
        category,
        count: suites.length,
      })),
    };
  },
};

/**
 * Get all functions in a specific suite
 */
export const getSuiteFunctionsTool = {
  name: "get_suite_functions",
  description: "Get all functions in a specific suite with their full signatures, parameters, and descriptions",
  inputSchema: z.object({
    suiteName: z.string().describe("The suite name (e.g., 'PF_EffectSuite', 'AEGP_LayerSuite')"),
  }),
  handler: async (args: { suiteName: string }) => {
    const suites = await loadSuites();
    const functions = await loadFunctions();

    // Find the suite (case-insensitive partial match)
    const suiteEntry = Object.entries(suites).find(([key, suite]: [string, any]) =>
      suite.name.toLowerCase().includes(args.suiteName.toLowerCase()) ||
      args.suiteName.toLowerCase().includes(suite.name.toLowerCase())
    );

    if (!suiteEntry) {
      // Show similar suites
      const similar = Object.entries(suites)
        .filter(([key, suite]: [string, any]) =>
          suite.name.toLowerCase().includes(args.suiteName.toLowerCase().substring(0, 4))
        )
        .map(([key, suite]) => suite)
        .slice(0, 10);

      return {
        error: `Suite '${args.suiteName}' not found`,
        similarSuites: similar.map((s: any) => ({
          name: s.name,
          category: s.category,
          functionCount: s.functions?.length || 0,
        })),
      };
    }

    const [suiteKey, suite] = suiteEntry;
    const typedSuite = suite as any;

    // Get full function details
    const functionDetails = (typedSuite.functions || []).map((funcName: string) => {
      // Try to find the function in the functions schema
      const fullFuncName = `${typedSuite.name}::${funcName}`;
      const funcData = functions[fullFuncName] || functions[funcName];

      if (funcData) {
        return {
          name: funcName,
          fullName: fullFuncName,
          returnType: funcData.returnType,
          parameters: funcData.parameters || [],
          description: funcData.description || "",
          header: funcData.header,
          isCallback: funcData.isCallback || false,
          isUndoable: funcData.isUndoable || false,
        };
      }

      // Return basic info if detailed info not found
      return {
        name: funcName,
        fullName: fullFuncName,
        description: "Function details not available",
      };
    });

    return {
      suite: {
        name: typedSuite.name,
        category: typedSuite.category || "uncategorized",
        header: typedSuite.header,
        version: typedSuite.version,
        versionConstant: typedSuite.versionConstant,
        defineName: typedSuite.defineName,
        line: typedSuite.line,
      },
      functions: functionDetails,
      summary: {
        totalFunctions: functionDetails.length,
        withParameters: functionDetails.filter((f: any) => f.parameters?.length > 0).length,
        callbacks: functionDetails.filter((f: any) => f.isCallback).length,
        undoable: functionDetails.filter((f: any) => f.isUndoable).length,
      },
    };
  },
};

/**
 * Search suites by name or function
 */
export const searchSuitesTool = {
  name: "search_suites",
  description: "Search for suites by name or by a function they contain",
  inputSchema: z.object({
    query: z.string().describe("Search query (suite name or function name)"),
    searchInFunctions: z.boolean().optional().describe("Also search in function names (default: true)"),
  }),
  handler: async (args: { query: string; searchInFunctions?: boolean }) => {
    const suites = await loadSuites();
    const searchInFunctions = args.searchInFunctions !== false;
    const query = args.query.toLowerCase();

    const results = Object.entries(suites)
      .filter(([key, suite]: [string, any]) => {
        // Match suite name
        if (suite.name.toLowerCase().includes(query)) {
          return true;
        }

        // Match function names if enabled
        if (searchInFunctions && suite.functions) {
          return suite.functions.some((func: string) =>
            func.toLowerCase().includes(query)
          );
        }

        return false;
      })
      .map(([key, suite]: [string, any]) => {
        const matchingFunctions = searchInFunctions
          ? (suite.functions || []).filter((func: string) =>
              func.toLowerCase().includes(query)
            )
          : [];

        return {
          name: suite.name,
          category: suite.category || "uncategorized",
          header: suite.header,
          version: suite.version,
          functionCount: suite.functions?.length || 0,
          matchedInName: suite.name.toLowerCase().includes(query),
          matchedFunctions: matchingFunctions,
        };
      });

    return {
      query: args.query,
      totalResults: results.length,
      results,
    };
  },
};

export const suiteTools = [
  listSuiteCategoresTool,
  listSuitesTool,
  getSuiteFunctionsTool,
  searchSuitesTool,
];
