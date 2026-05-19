/**
 * Example: Using AE SDK MCP Tools
 *
 * This file demonstrates how to use the specialized tools
 * for querying the After Effects SDK schema.
 */

import { allTools, toolRegistry, getToolByName } from "./index.js";

// Example 1: Query GPU Framework Information
async function exampleGPUFramework() {
  console.log("=== GPU Framework Example ===\n");

  const tool = getToolByName("get_gpu_framework");
  if (!tool) return;

  const result: any = await (tool.handler as any)({ framework: "CUDA" });

  console.log(`Framework: ${result.framework}`);
  console.log(`Enum Value: ${result.enumValue.name} = ${result.enumValue.value}`);
  console.log(`Total GPU Suites: ${result.summary.totalSuites}`);
  console.log(`Total GPU Functions: ${result.summary.totalFunctions}`);
  console.log("\nAvailable Frameworks:");
  result.allFrameworks.forEach((fw: any) => {
    console.log(`  - ${fw.name}: ${fw.numericValue}`);
  });
  console.log("\n");
}

// Example 2: List Pixel Formats
async function examplePixelFormats() {
  console.log("=== Pixel Formats Example ===\n");

  const tool = getToolByName("list_pixel_formats");
  if (!tool) return;

  const result: any = await (tool.handler as any)({ category: "GPU" });

  console.log(`Filter: ${result.filterApplied}`);
  console.log(`Total Formats: ${result.totalFormats}`);
  console.log("\nGPU Pixel Formats:");
  result.formats.slice(0, 5).forEach((fmt: any) => {
    console.log(`  - ${fmt.name}`);
    if (fmt.description) {
      console.log(`    ${fmt.description}`);
    }
  });
  console.log("\n");
}

// Example 3: Explore Suite Categories
async function exampleSuiteCategories() {
  console.log("=== Suite Categories Example ===\n");

  const tool = getToolByName("list_suite_categories");
  if (!tool) return;

  const result: any = await (tool.handler as any)({});

  console.log(`Total Categories: ${result.totalCategories}`);
  console.log(`Total Suites: ${result.totalSuites}`);
  console.log("\nCategories:");
  result.categories.forEach((cat: any) => {
    console.log(`  ${cat.name}: ${cat.count} suites`);
  });
  console.log("\n");
}

// Example 4: Get Suite Functions
async function exampleSuiteFunctions() {
  console.log("=== Suite Functions Example ===\n");

  const tool = getToolByName("get_suite_functions");
  if (!tool) return;

  const result: any = await (tool.handler as any)({ suiteName: "PF_EffectSuite" });

  if (!result.error) {
    console.log(`Suite: ${result.suite.name}`);
    console.log(`Category: ${result.suite.category}`);
    console.log(`Header: ${result.suite.header}`);
    console.log(`Version: ${result.suite.version}`);
    console.log(`\nTotal Functions: ${result.summary.totalFunctions}`);
    console.log("Functions:");
    result.functions.slice(0, 5).forEach((func: any) => {
      console.log(`  - ${func.name}`);
      if (func.returnType) {
        console.log(`    Returns: ${func.returnType}`);
      }
      if (func.description) {
        console.log(`    ${func.description}`);
      }
    });
  }
  console.log("\n");
}

// Example 5: List OutFlags
async function exampleOutFlags() {
  console.log("=== OutFlags Example ===\n");

  const tool = getToolByName("list_outflags");
  if (!tool) return;

  const result: any = await (tool.handler as any)({});

  console.log(`Total Flags: ${result.totalFlags}`);
  console.log("\nCommon Flags:");
  result.flags
    .filter((f: any) => [
      "PF_OutFlag_PIX_INDEPENDENT",
      "PF_OutFlag_DEEP_COLOR_AWARE",
      "PF_OutFlag_I_USE_SHUTTER_ANGLE",
      "PF_OutFlag_CUSTOM_UI",
    ].includes(f.name))
    .forEach((flag: any) => {
      console.log(`  ${flag.name}:`);
      console.log(`    Value: ${flag.value} (bit ${flag.bitPosition})`);
      if (flag.description) {
        console.log(`    ${flag.description}`);
      }
    });
  console.log("\n");
}

// Example 6: Get Command Info
async function exampleCommandInfo() {
  console.log("=== Command Info Example ===\n");

  const tool = getToolByName("get_command_info");
  if (!tool) return;

  const result: any = await (tool.handler as any)({ command: "GLOBAL_SETUP" });

  if (!result.error) {
    console.log(`Command: ${result.name}`);
    console.log(`Value: ${result.numericValue}`);
    console.log(`Description: ${result.description}`);
    if (result.usage) {
      console.log(`\nUsage:`);
      console.log(`  ${result.usage.description}`);
      if (result.usage.timing) {
        console.log(`  Timing: ${result.usage.timing}`);
      }
      if (result.usage.common_outflags) {
        console.log(`  Common OutFlags:`);
        result.usage.common_outflags.forEach((flag: string) => {
          console.log(`    - ${flag}`);
        });
      }
    }
  }
  console.log("\n");
}

// Example 7: List Commands by Category
async function exampleListCommands() {
  console.log("=== List Commands Example ===\n");

  const tool = getToolByName("list_commands");
  if (!tool) return;

  const result: any = await (tool.handler as any)({ category: "setup" });

  console.log(`Category: ${result.filterApplied}`);
  console.log(`Total Commands: ${result.totalCommands}`);
  console.log("\nSetup Commands:");
  result.commands.forEach((cmd: any) => {
    console.log(`  ${cmd.name} (${cmd.numericValue})`);
    if (cmd.description) {
      console.log(`    ${cmd.description}`);
    }
  });
  console.log("\n");
}

// Example 8: Search Enums
async function exampleSearchEnums() {
  console.log("=== Search Enums Example ===\n");

  const tool = getToolByName("search_enums");
  if (!tool) return;

  const result: any = await (tool.handler as any)({ query: "GPU" });

  console.log(`Query: ${result.query}`);
  console.log(`Category Filter: ${result.categoryFilter}`);
  console.log(`Total Results: ${result.totalResults}`);
  console.log("\nResults:");
  result.results.slice(0, 3).forEach((res: any) => {
    console.log(`  ${res.name} (${res.category})`);
    console.log(`    Total Values: ${res.totalValues}`);
    console.log(`    Header: ${res.header}`);
    if (res.matchingValues.length > 0) {
      console.log(`    Matching Values:`);
      res.matchingValues.slice(0, 3).forEach((val: any) => {
        console.log(`      - ${val.name}`);
      });
    }
  });
  console.log("\n");
}

// Example 9: Get Enum Values
async function exampleGetEnumValues() {
  console.log("=== Get Enum Values Example ===\n");

  const tool = getToolByName("get_enum_values");
  if (!tool) return;

  const result: any = await (tool.handler as any)({ enumName: "PF_Quality" });

  if (!result.error) {
    console.log(`Enum: ${result.name}`);
    console.log(`Header: ${result.header}`);
    console.log(`Category: ${result.category}`);
    console.log(`Is Flags: ${result.isFlags}`);
    console.log(`Total Values: ${result.totalValues}`);
    console.log("\nValues:");
    result.values.forEach((val: any) => {
      console.log(`  ${val.name} = ${val.value}`);
      if (val.description) {
        console.log(`    ${val.description}`);
      }
    });
  }
  console.log("\n");
}

// Example 10: Tool Discovery
function exampleToolDiscovery() {
  console.log("=== Tool Discovery Example ===\n");

  console.log(`Total Tools: ${allTools.length}`);
  console.log("\nAvailable Tools:");

  // Group tools by category
  const categories = {
    gpu: allTools.filter(t => t.name.includes("gpu") || t.name.includes("pixel")),
    suite: allTools.filter(t => t.name.includes("suite")),
    enum: allTools.filter(t => ["outflag", "command", "enum"].some(k => t.name.includes(k))),
  };

  Object.entries(categories).forEach(([category, tools]) => {
    console.log(`\n${category.toUpperCase()} Tools (${tools.length}):`);
    tools.forEach(tool => {
      console.log(`  - ${tool.name}`);
      console.log(`    ${tool.description}`);
    });
  });
  console.log("\n");
}

// Run all examples
async function runAllExamples() {
  console.log("╔════════════════════════════════════════════╗");
  console.log("║  After Effects SDK MCP Tools Examples     ║");
  console.log("╚════════════════════════════════════════════╝\n");

  try {
    // Discovery
    exampleToolDiscovery();

    // GPU Tools
    await exampleGPUFramework();
    await examplePixelFormats();

    // Suite Tools
    await exampleSuiteCategories();
    await exampleSuiteFunctions();

    // Enum Tools
    await exampleOutFlags();
    await exampleCommandInfo();
    await exampleListCommands();
    await exampleSearchEnums();
    await exampleGetEnumValues();

    console.log("✓ All examples completed successfully!");
  } catch (error) {
    console.error("Error running examples:", error);
    process.exit(1);
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runAllExamples();
}

export {
  exampleGPUFramework,
  examplePixelFormats,
  exampleSuiteCategories,
  exampleSuiteFunctions,
  exampleOutFlags,
  exampleCommandInfo,
  exampleListCommands,
  exampleSearchEnums,
  exampleGetEnumValues,
  exampleToolDiscovery,
  runAllExamples,
};
