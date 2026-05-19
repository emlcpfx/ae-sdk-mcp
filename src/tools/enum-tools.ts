import { z } from "zod";
import * as fs from "fs/promises";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Schema directory path
const SCHEMA_DIR = path.resolve(__dirname, "../../schema");

// Lazy loaded schema data
let enumsCache: any = null;

async function loadEnums() {
  if (!enumsCache) {
    const data = await fs.readFile(path.join(SCHEMA_DIR, "enums.json"), "utf-8");
    enumsCache = JSON.parse(data);
  }
  return enumsCache;
}

/**
 * List all PF_OutFlag values
 */
export const listOutFlagsTool = {
  name: "list_outflags",
  description: "List all PF_OutFlag values with their bit values and descriptions. These flags control effect behavior and are set during PF_Cmd_GLOBAL_SETUP and other commands.",
  inputSchema: z.object({}),
  handler: async () => {
    const enums = await loadEnums();

    const outFlagEnum = enums["PF_OutFlag"];

    if (!outFlagEnum) {
      return { error: "PF_OutFlag enum not found in schema" };
    }

    const flags = (outFlagEnum.values || []).map((flag: any) => ({
      name: flag.name,
      value: flag.value,
      numericValue: flag.numericValue,
      bitPosition: flag.numericValue ? Math.log2(flag.numericValue) : null,
      description: flag.description || "",
      header: outFlagEnum.header,
    }));

    return {
      enum: outFlagEnum.name,
      header: outFlagEnum.header,
      line: outFlagEnum.line,
      totalFlags: flags.length,
      flags,
      usage: {
        description: "PF_OutFlags control effect capabilities and behavior. Set these in PF_Cmd_GLOBAL_SETUP or PF_Cmd_QUERY_DYNAMIC_FLAGS.",
        commonFlags: [
          "PF_OutFlag_PIX_INDEPENDENT - Effect is pixel-independent",
          "PF_OutFlag_DEEP_COLOR_AWARE - Supports deep color (16/32-bit)",
          "PF_OutFlag_I_USE_SHUTTER_ANGLE - Uses motion blur shutter angle",
          "PF_OutFlag_I_USE_AUDIO - Effect uses audio",
          "PF_OutFlag_CUSTOM_UI - Has custom UI",
        ],
      },
    };
  },
};

/**
 * List all PF_OutFlag2 values
 */
export const listOutFlags2Tool = {
  name: "list_outflags2",
  description: "List all PF_OutFlag2 values (extended flags). These are additional capability flags introduced in later versions.",
  inputSchema: z.object({}),
  handler: async () => {
    const enums = await loadEnums();

    const outFlag2Enum = enums["PF_OutFlag2"];

    if (!outFlag2Enum) {
      return { error: "PF_OutFlag2 enum not found in schema" };
    }

    const flags = (outFlag2Enum.values || []).map((flag: any) => ({
      name: flag.name,
      value: flag.value,
      numericValue: flag.numericValue,
      bitPosition: flag.numericValue ? Math.log2(flag.numericValue) : null,
      description: flag.description || "",
      header: outFlag2Enum.header,
    }));

    return {
      enum: outFlag2Enum.name,
      header: outFlag2Enum.header,
      line: outFlag2Enum.line,
      totalFlags: flags.length,
      flags,
      usage: {
        description: "PF_OutFlag2 provides extended capability flags for modern effects.",
        commonFlags: [
          "PF_OutFlag2_SUPPORTS_SMART_RENDER - Supports smart rendering",
          "PF_OutFlag2_FLOAT_COLOR_AWARE - Supports 32-bit float color",
          "PF_OutFlag2_SUPPORTS_THREADED_RENDERING - Supports multi-threading",
          "PF_OutFlag2_SUPPORTS_GPU_RENDER_F32 - Supports GPU rendering in 32-bit float",
        ],
      },
    };
  },
};

/**
 * Get information about a specific PF_Cmd command selector
 */
export const getCommandInfoTool = {
  name: "get_command_info",
  description: "Get detailed information about a specific PF_Cmd selector (command). These are the entry points After Effects calls in your effect plugin.",
  inputSchema: z.object({
    command: z.string().describe("Command name (e.g., 'GLOBAL_SETUP', 'PF_Cmd_RENDER', 'ABOUT')"),
  }),
  handler: async (args: { command: string }) => {
    const enums = await loadEnums();

    const cmdEnum = enums["PF_Cmd"];

    if (!cmdEnum) {
      return { error: "PF_Cmd enum not found in schema" };
    }

    // Normalize command name
    let searchName = args.command;
    if (!searchName.startsWith("PF_Cmd_")) {
      searchName = `PF_Cmd_${args.command}`;
    }

    // Find the command
    const command = cmdEnum.values?.find((cmd: any) =>
      cmd.name === searchName ||
      cmd.name.toLowerCase() === searchName.toLowerCase() ||
      cmd.name.replace("PF_Cmd_", "").toLowerCase() === args.command.toLowerCase()
    );

    if (!command) {
      // Show similar commands
      const similar = cmdEnum.values?.filter((cmd: any) =>
        cmd.name.toLowerCase().includes(args.command.toLowerCase())
      ).slice(0, 10) || [];

      return {
        error: `Command '${args.command}' not found`,
        similarCommands: similar.map((c: any) => ({
          name: c.name,
          value: c.numericValue,
          description: c.description || "",
        })),
      };
    }

    // Get common parameters and usage info
    const usage = getCommandUsageInfo(command.name);

    return {
      name: command.name,
      value: command.value,
      numericValue: command.numericValue,
      description: command.description || "",
      header: cmdEnum.header,
      usage,
    };
  },
};

/**
 * List all PF_Cmd selectors
 */
export const listCommandsTool = {
  name: "list_commands",
  description: "List all PF_Cmd selector values (command entry points). These are the messages After Effects sends to your effect plugin.",
  inputSchema: z.object({
    category: z.enum(["setup", "render", "params", "ui", "sequence", "all"]).optional()
      .describe("Filter by command category"),
  }),
  handler: async (args: { category?: string }) => {
    const enums = await loadEnums();

    const cmdEnum = enums["PF_Cmd"];

    if (!cmdEnum) {
      return { error: "PF_Cmd enum not found in schema" };
    }

    let commands = (cmdEnum.values || []).map((cmd: any) => ({
      name: cmd.name,
      value: cmd.value,
      numericValue: cmd.numericValue,
      description: cmd.description || "",
      category: categorizeCommand(cmd.name),
    }));

    // Filter by category if specified
    if (args.category && args.category !== "all") {
      commands = commands.filter((cmd: any) => cmd.category === args.category);
    }

    // Group by category
    const byCategory = commands.reduce((acc: any, cmd: any) => {
      if (!acc[cmd.category]) {
        acc[cmd.category] = [];
      }
      acc[cmd.category].push(cmd);
      return acc;
    }, {});

    return {
      enum: cmdEnum.name,
      header: cmdEnum.header,
      filterApplied: args.category || "none",
      totalCommands: commands.length,
      commands,
      byCategory,
      summary: {
        setup: byCategory.setup?.length || 0,
        render: byCategory.render?.length || 0,
        params: byCategory.params?.length || 0,
        ui: byCategory.ui?.length || 0,
        sequence: byCategory.sequence?.length || 0,
        other: byCategory.other?.length || 0,
      },
      requiredCommands: [
        "PF_Cmd_ABOUT",
        "PF_Cmd_GLOBAL_SETUP",
        "PF_Cmd_PARAMS_SETUP",
        "PF_Cmd_RENDER",
      ],
    };
  },
};

/**
 * Search enums by name or value
 */
export const searchEnumsTool = {
  name: "search_enums",
  description: "Search for enums by name, value name, or category. Useful for finding flags, error codes, or constants.",
  inputSchema: z.object({
    query: z.string().describe("Search query (enum name or value name)"),
    category: z.string().optional().describe("Optional category filter (e.g., 'gpu', 'pixelformat', 'error')"),
  }),
  handler: async (args: { query: string; category?: string }) => {
    const enums = await loadEnums();
    const query = args.query.toLowerCase();

    const results = Object.entries(enums)
      .filter(([key, enumData]: [string, any]) => {
        // Filter by category if specified
        if (args.category && enumData.category !== args.category) {
          return false;
        }

        // Match enum name
        if (key.toLowerCase().includes(query)) {
          return true;
        }

        // Match value names
        if (enumData.values) {
          return enumData.values.some((val: any) =>
            val.name.toLowerCase().includes(query)
          );
        }

        return false;
      })
      .map(([key, enumData]: [string, any]) => {
        const matchingValues = enumData.values?.filter((val: any) =>
          val.name.toLowerCase().includes(query)
        ) || [];

        return {
          name: enumData.name,
          header: enumData.header,
          category: enumData.category || "uncategorized",
          isFlags: enumData.isFlags || false,
          totalValues: enumData.values?.length || 0,
          matchedInName: key.toLowerCase().includes(query),
          matchingValues: matchingValues.slice(0, 10),
        };
      })
      .slice(0, 50); // Limit results

    return {
      query: args.query,
      categoryFilter: args.category || "none",
      totalResults: results.length,
      results,
    };
  },
};

/**
 * Get all values from a specific enum
 */
export const getEnumValuesTool = {
  name: "get_enum_values",
  description: "Get all values from a specific enum (e.g., PF_OutFlag, A_Err, PF_Quality)",
  inputSchema: z.object({
    enumName: z.string().describe("The enum name (e.g., 'PF_OutFlag', 'A_Err', 'PF_Quality')"),
  }),
  handler: async (args: { enumName: string }) => {
    const enums = await loadEnums();

    // Find enum (case-insensitive)
    const enumEntry = Object.entries(enums).find(([key, data]: [string, any]) =>
      key.toLowerCase() === args.enumName.toLowerCase() ||
      data.name.toLowerCase() === args.enumName.toLowerCase()
    );

    if (!enumEntry) {
      // Show similar enums
      const similar = Object.entries(enums)
        .filter(([key, data]: [string, any]) =>
          key.toLowerCase().includes(args.enumName.toLowerCase())
        )
        .slice(0, 10);

      return {
        error: `Enum '${args.enumName}' not found`,
        similarEnums: similar.map(([key, data]) => ({
          name: key,
          category: (data as any).category,
          valueCount: (data as any).values?.length || 0,
        })),
      };
    }

    const [key, enumData] = enumEntry;
    const typedEnum = enumData as any;
    const typedEnumSafe: any = typedEnum;

    return {
      name: typedEnumSafe.name,
      header: typedEnumSafe.header,
      line: typedEnumSafe.line,
      category: typedEnumSafe.category || "uncategorized",
      isFlags: typedEnumSafe.isFlags || false,
      totalValues: typedEnumSafe.values?.length || 0,
      values: (typedEnumSafe.values || []).map((val: any) => ({
        name: val.name,
        value: val.value,
        numericValue: val.numericValue,
        description: val.description || "",
      })),
    };
  },
};

// Helper functions

function categorizeCommand(cmdName: string): string {
  const name = cmdName.toLowerCase();

  if (name.includes("setup")) return "setup";
  if (name.includes("render") || name.includes("frame")) return "render";
  if (name.includes("param")) return "params";
  if (name.includes("ui") || name.includes("dialog") || name.includes("event")) return "ui";
  if (name.includes("sequence")) return "sequence";

  return "other";
}

function getCommandUsageInfo(cmdName: string): any {
  const usageMap: { [key: string]: any } = {
    PF_Cmd_ABOUT: {
      description: "Display information about your effect. Called when user clicks 'About' button.",
      parameters: ["in_data", "out_data", "params", "output"],
      timing: "Can be called at any time",
    },
    PF_Cmd_GLOBAL_SETUP: {
      description: "One-time initialization. Allocate global data, set PF_OutFlags.",
      parameters: ["in_data", "out_data", "params", "output"],
      timing: "Called once when effect is loaded",
      common_outflags: ["PF_OutFlag_PIX_INDEPENDENT", "PF_OutFlag_DEEP_COLOR_AWARE"],
    },
    PF_Cmd_PARAMS_SETUP: {
      description: "Define effect parameters using PF_ADD_PARAM macro.",
      parameters: ["in_data", "out_data", "params", "output"],
      timing: "Called during effect initialization",
    },
    PF_Cmd_RENDER: {
      description: "Render the effect. Main processing entry point.",
      parameters: ["in_data", "out_data", "params", "output"],
      timing: "Called for each frame that needs rendering",
    },
    PF_Cmd_SEQUENCE_SETUP: {
      description: "Setup per-sequence (instance) data.",
      parameters: ["in_data", "out_data", "params", "output"],
      timing: "Called when effect is applied to a layer",
    },
    PF_Cmd_SEQUENCE_SETDOWN: {
      description: "Clean up sequence data.",
      parameters: ["in_data", "out_data", "params", "output"],
      timing: "Called when effect is removed",
    },
  };

  return usageMap[cmdName] || {
    description: "See After Effects SDK documentation for details",
  };
}

export const enumTools = [
  listOutFlagsTool,
  listOutFlags2Tool,
  getCommandInfoTool,
  listCommandsTool,
  searchEnumsTool,
  getEnumValuesTool,
];
