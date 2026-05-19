import { z } from "zod";
import * as fs from "fs/promises";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Schema directory path
const SCHEMA_DIR = path.resolve(__dirname, "../../schema");

// GPU Framework enum mapping
const GPU_FRAMEWORKS = {
  CUDA: "PF_GPU_Framework_CUDA",
  OpenCL: "PF_GPU_Framework_OPENCL",
  Metal: "PF_GPU_Framework_METAL",
  DirectX: "PF_GPU_Framework_DIRECTX",
} as const;

// Lazy loaded schema data
let enumsCache: any = null;
let functionsCache: any = null;
let suitesCache: any = null;
let structsCache: any = null;

async function loadEnums() {
  if (!enumsCache) {
    const data = await fs.readFile(path.join(SCHEMA_DIR, "enums.json"), "utf-8");
    enumsCache = JSON.parse(data);
  }
  return enumsCache;
}

async function loadFunctions() {
  if (!functionsCache) {
    const data = await fs.readFile(path.join(SCHEMA_DIR, "functions.json"), "utf-8");
    functionsCache = JSON.parse(data);
  }
  return functionsCache;
}

async function loadSuites() {
  if (!suitesCache) {
    const data = await fs.readFile(path.join(SCHEMA_DIR, "suites.json"), "utf-8");
    suitesCache = JSON.parse(data);
  }
  return suitesCache;
}

async function loadStructs() {
  if (!structsCache) {
    const data = await fs.readFile(path.join(SCHEMA_DIR, "structs.json"), "utf-8");
    structsCache = JSON.parse(data);
  }
  return structsCache;
}

/**
 * Get GPU framework information
 */
export const getGPUFrameworkTool = {
  name: "get_gpu_framework",
  description: "Get all GPU device suite functions and related information for a specific framework (CUDA, OpenCL, Metal, or DirectX)",
  inputSchema: z.object({
    framework: z.enum(["CUDA", "OpenCL", "Metal", "DirectX"]).describe("The GPU framework to query"),
  }),
  handler: async (args: { framework: "CUDA" | "OpenCL" | "Metal" | "DirectX" }) => {
    const enums = await loadEnums();
    const functions = await loadFunctions();
    const suites = await loadSuites();
    const structs = await loadStructs();

    const frameworkEnum = GPU_FRAMEWORKS[args.framework];
    const gpuFrameworkEnum = enums["PF_GPU_Framework"];

    // Get the framework enum value
    const frameworkValue = gpuFrameworkEnum?.values?.find(
      (v: any) => v.name === frameworkEnum
    );

    // Find GPU-related suites
    const gpuSuites = Object.values(suites).filter((suite: any) =>
      suite.category === "gpu" || suite.name.includes("GPU")
    );

    // Find GPU-related functions
    const gpuFunctions = Object.entries(functions)
      .filter(([key, func]: [string, any]) =>
        key.toLowerCase().includes("gpu") ||
        func.category === "gpu" ||
        func.description?.toLowerCase().includes("gpu")
      )
      .map(([key, func]: [string, any]) => {
        const typedFunc = func as Record<string, any>;
        return {
          name: key,
          ...typedFunc
        };
      });

    // Find GPU-related structs
    const gpuStructs = Object.entries(structs)
      .filter(([key, struct]: [string, any]) =>
        key.includes("GPU") || key.includes("Gpu")
      )
      .map(([key, struct]: [string, any]) => {
        const typedStruct = struct as Record<string, any>;
        return {
          name: key,
          ...typedStruct
        };
      });

    return {
      framework: args.framework,
      enumValue: {
        name: frameworkValue?.name,
        value: frameworkValue?.numericValue,
        description: frameworkValue?.description || `${args.framework} GPU framework`,
      },
      allFrameworks: gpuFrameworkEnum?.values || [],
      suites: gpuSuites.map((suite: any) => ({
        name: suite.name,
        header: suite.header,
        version: suite.version,
        functions: suite.functions,
        category: suite.category,
      })),
      functions: gpuFunctions.slice(0, 50), // Limit to prevent overflow
      structs: gpuStructs.slice(0, 20),
      summary: {
        totalSuites: gpuSuites.length,
        totalFunctions: gpuFunctions.length,
        totalStructs: gpuStructs.length,
      },
    };
  },
};

/**
 * List all GPU-related functions
 */
export const listGPUFunctionsTool = {
  name: "list_gpu_functions",
  description: "List all GPU-related functions across all frameworks and suites",
  inputSchema: z.object({}),
  handler: async () => {
    const functions = await loadFunctions();
    const suites = await loadSuites();

    // Find GPU-related functions
    const gpuFunctions = Object.entries(functions)
      .filter(([key, func]: [string, any]) =>
        key.toLowerCase().includes("gpu") ||
        func.category === "gpu" ||
        func.description?.toLowerCase().includes("gpu") ||
        func.suite?.toLowerCase().includes("gpu")
      )
      .map(([key, func]: [string, any]) => ({
        name: key,
        suite: func.suite,
        returnType: func.returnType,
        parameters: func.parameters,
        description: func.description,
        header: func.header,
        category: func.category,
      }));

    // Find GPU suites
    const gpuSuites = Object.values(suites).filter((suite: any) =>
      suite.category === "gpu" || suite.name.includes("GPU")
    );

    return {
      functions: gpuFunctions,
      suites: gpuSuites.map((s: any) => s.name),
      summary: {
        totalFunctions: gpuFunctions.length,
        totalSuites: gpuSuites.length,
      },
    };
  },
};

/**
 * Get pixel format details
 */
export const getPixelFormatTool = {
  name: "get_pixel_format",
  description: "Get detailed information about a specific pixel format (e.g., PF_PixelFormat_ARGB32, PF_PixelFormat_GPU_BGRA128)",
  inputSchema: z.object({
    name: z.string().describe("The pixel format name (e.g., 'ARGB32', 'GPU_BGRA128', 'BGRA32')"),
  }),
  handler: async (args: { name: string }) => {
    const enums = await loadEnums();

    const pixelFormatEnum = enums["PF_PixelFormat"];
    const prPixelFormatEnum = enums["PrPixelFormat_BGRA_4444"];

    if (!pixelFormatEnum) {
      return { error: "Pixel format enum not found in schema" };
    }

    // Normalize the search name
    let searchName = args.name;
    if (!searchName.startsWith("PF_PixelFormat_") && !searchName.startsWith("PrPixelFormat_")) {
      searchName = `PF_PixelFormat_${args.name}`;
    }

    // Search in both PF and Pr enums
    let format = pixelFormatEnum.values?.find((v: any) =>
      v.name === searchName ||
      v.name.includes(args.name) ||
      v.name.toLowerCase().includes(args.name.toLowerCase())
    );

    if (!format && prPixelFormatEnum) {
      format = prPixelFormatEnum.values?.find((v: any) =>
        v.name === searchName ||
        v.name.includes(args.name) ||
        v.name.toLowerCase().includes(args.name.toLowerCase())
      );
    }

    if (!format) {
      // Return all matching formats if exact match not found
      const matches = pixelFormatEnum.values?.filter((v: any) =>
        v.name.toLowerCase().includes(args.name.toLowerCase())
      ) || [];

      return {
        exactMatch: null,
        possibleMatches: matches.slice(0, 10),
        message: matches.length === 0
          ? `No pixel format found matching '${args.name}'`
          : `No exact match found. Showing ${matches.length} possible matches.`,
      };
    }

    return {
      name: format.name,
      value: format.value,
      numericValue: format.numericValue,
      description: format.description || "No description available",
      header: pixelFormatEnum.header,
      enum: pixelFormatEnum.name,
      category: format.name.includes("GPU") ? "GPU" :
                format.name.startsWith("Pr") ? "Premiere" :
                format.name.includes("YUV") || format.name.includes("VUYA") ? "YUV" : "AE",
    };
  },
};

/**
 * List pixel formats by category
 */
export const listPixelFormatsTool = {
  name: "list_pixel_formats",
  description: "List all pixel formats, optionally filtered by category (AE, GPU, Premiere, YUV)",
  inputSchema: z.object({
    category: z.enum(["AE", "GPU", "Premiere", "YUV"]).optional().describe("Optional category filter"),
  }),
  handler: async (args: { category?: "AE" | "GPU" | "Premiere" | "YUV" }) => {
    const enums = await loadEnums();

    const pixelFormatEnum = enums["PF_PixelFormat"];
    const prPixelFormatEnum = enums["PrPixelFormat_BGRA_4444"];

    if (!pixelFormatEnum) {
      return { error: "Pixel format enum not found in schema" };
    }

    let formats = pixelFormatEnum.values || [];

    // Add Premiere formats
    if (prPixelFormatEnum?.values) {
      formats = [...formats, ...prPixelFormatEnum.values];
    }

    // Categorize formats
    const categorized = formats.map((format: any) => ({
      name: format.name,
      value: format.value,
      numericValue: format.numericValue,
      description: format.description || "",
      category: format.name.includes("GPU") ? "GPU" :
                format.name.startsWith("Pr") ? "Premiere" :
                format.name.includes("YUV") || format.name.includes("VUYA") ? "YUV" : "AE",
    }));

    // Filter by category if specified
    let filtered = categorized;
    if (args.category) {
      filtered = categorized.filter((f: any) => f.category === args.category);
    }

    // Group by category
    const grouped = filtered.reduce((acc: any, format: any) => {
      if (!acc[format.category]) {
        acc[format.category] = [];
      }
      acc[format.category].push(format);
      return acc;
    }, {});

    return {
      filterApplied: args.category || "none",
      totalFormats: filtered.length,
      formats: filtered,
      byCategory: grouped,
      summary: {
        AE: grouped.AE?.length || 0,
        GPU: grouped.GPU?.length || 0,
        Premiere: grouped.Premiere?.length || 0,
        YUV: grouped.YUV?.length || 0,
      },
    };
  },
};

export const gpuTools = [
  getGPUFrameworkTool,
  listGPUFunctionsTool,
  getPixelFormatTool,
  listPixelFormatsTool,
];
