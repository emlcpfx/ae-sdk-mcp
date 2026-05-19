/**
 * Suite Metadata Extractor for After Effects SDK
 *
 * Extracts suite metadata from parsed structs to create SDKSuite entities.
 *
 * Suites are the primary API mechanism in AE SDK - struct collections of
 * function pointers that plugins acquire at runtime.
 *
 * Pattern matching:
 * - Struct: PF_GPUDeviceSuite1
 * - Define: kPFGPUDeviceSuite
 * - Version: kPFGPUDeviceSuiteVersion1
 *
 * From 222 suite structs, we extract ~80 unique suite versions.
 */

import type { SDKStruct, SDKMacro, SDKSuite } from '../types.js';

/**
 * Extract all suites from parsed structs and macros
 *
 * @param structs - All parsed structs (filtered to category='suite')
 * @param macros - All parsed macros (for finding suite defines and versions)
 * @returns Array of SDKSuite objects with metadata
 */
export function extractSuites(structs: SDKStruct[], macros: SDKMacro[]): SDKSuite[] {
  const suites: SDKSuite[] = [];

  // Build a lookup map for macros by name for faster searching
  const macroMap = new Map<string, SDKMacro>();
  for (const macro of macros) {
    macroMap.set(macro.name, macro);
  }

  // Process each suite struct
  for (const struct of structs) {
    // Only process structs categorized as suites
    if (struct.category !== 'suite') {
      continue;
    }

    // Parse suite name and version from struct name
    const { suiteName, version } = parseSuiteName(struct.name);

    // Find the suite define name (e.g., kPFGPUDeviceSuite)
    const defineName = findSuiteDefineName(suiteName, macroMap);

    // Find the version constant (e.g., kPFGPUDeviceSuiteVersion1)
    const versionConstant = findVersionConstant(suiteName, version, macroMap);

    // Extract function names from function pointer fields
    const functions = extractSuiteFunctions(struct);

    // Determine suite category from struct name/category
    const category = determineSuiteCategory(suiteName, struct);

    // Extract description from struct if available
    const description = struct.description;

    // Create the suite object
    const suite: SDKSuite = {
      name: suiteName,
      header: struct.header,
      line: struct.line,
      defineName,
      versionConstant,
      version,
      description,
      functions,
      category,
    };

    suites.push(suite);
  }

  return suites;
}

/**
 * Parse suite name and version from struct name
 *
 * Examples:
 * - "PF_GPUDeviceSuite1" -> { suiteName: "PF_GPUDeviceSuite", version: 1 }
 * - "AEGP_ProjSuite6" -> { suiteName: "AEGP_ProjSuite", version: 6 }
 * - "PF_AdvItemSuite" -> { suiteName: "PF_AdvItemSuite", version: 1 }
 *
 * @param structName - Full struct name from typedef
 * @returns Suite name without version and version number
 */
function parseSuiteName(structName: string): {
  suiteName: string;
  version: number;
} {
  // Match pattern like "SomeSuite1", "SomeSuite6", etc.
  // Version number is typically at the end
  const match = structName.match(/^(.+?)(\d+)$/);

  if (match) {
    return {
      suiteName: match[1],
      version: parseInt(match[2], 10),
    };
  }

  // No version number found - assume version 1
  return {
    suiteName: structName,
    version: 1,
  };
}

/**
 * Find the suite define name constant
 *
 * Converts suite struct name to define name pattern:
 * - PF_GPUDeviceSuite -> kPFGPUDeviceSuite
 * - AEGP_ProjSuite -> kAEGPProjSuite
 * - PF_AdvItemSuite -> kPFAdvItemSuite
 *
 * Patterns observed:
 * 1. Remove underscores from prefix (PF_ -> PF, AEGP_ -> AEGP)
 * 2. Add 'k' prefix
 * 3. Keep rest of name as-is
 *
 * @param suiteName - Base suite name without version
 * @param macroMap - Map of all macros for lookup
 * @returns Suite define name or generated fallback
 */
function findSuiteDefineName(
  suiteName: string,
  macroMap: Map<string, SDKMacro>
): string {
  // Common patterns to try
  const patterns = [
    // Pattern 1: kPFGPUDeviceSuite (remove first underscore)
    () => {
      const withoutUnderscore = suiteName.replace(/^([A-Z]+)_/, '$1');
      return `k${withoutUnderscore}`;
    },

    // Pattern 2: kAEGPProjSuite (for AEGP_ prefix)
    () => {
      if (suiteName.startsWith('AEGP_')) {
        return `kAEGP${suiteName.substring(5)}`;
      }
      return null;
    },

    // Pattern 3: Direct with k prefix
    () => `k${suiteName}`,

    // Pattern 4: Remove all underscores
    () => `k${suiteName.replace(/_/g, '')}`,
  ];

  // Try each pattern and see if it exists in macros
  for (const pattern of patterns) {
    const candidate = pattern();
    if (candidate && macroMap.has(candidate)) {
      return candidate;
    }
  }

  // Fallback: use pattern 1 (most common)
  const withoutUnderscore = suiteName.replace(/^([A-Z]+)_/, '$1');
  return `k${withoutUnderscore}`;
}

/**
 * Find the suite version constant
 *
 * Converts suite name and version to version constant:
 * - PF_GPUDeviceSuite v1 -> kPFGPUDeviceSuiteVersion1
 * - AEGP_ProjSuite v6 -> kAEGPProjSuiteVersion6
 *
 * @param suiteName - Base suite name without version
 * @param version - Suite version number
 * @param macroMap - Map of all macros for lookup
 * @returns Version constant name or generated fallback
 */
function findVersionConstant(
  suiteName: string,
  version: number,
  macroMap: Map<string, SDKMacro>
): string {
  // Common patterns to try
  const patterns = [
    // Pattern 1: kPFGPUDeviceSuiteVersion1
    () => {
      const withoutUnderscore = suiteName.replace(/^([A-Z]+)_/, '$1');
      return `k${withoutUnderscore}Version${version}`;
    },

    // Pattern 2: kAEGPProjSuiteVersion6
    () => {
      if (suiteName.startsWith('AEGP_')) {
        return `kAEGP${suiteName.substring(5)}Version${version}`;
      }
      return null;
    },

    // Pattern 3: Direct with k prefix
    () => `k${suiteName}Version${version}`,

    // Pattern 4: Remove all underscores
    () => `k${suiteName.replace(/_/g, '')}Version${version}`,
  ];

  // Try each pattern and see if it exists in macros
  for (const pattern of patterns) {
    const candidate = pattern();
    if (candidate && macroMap.has(candidate)) {
      return candidate;
    }
  }

  // Fallback: use pattern 1 (most common)
  const withoutUnderscore = suiteName.replace(/^([A-Z]+)_/, '$1');
  return `k${withoutUnderscore}Version${version}`;
}

/**
 * Extract function names from suite struct
 *
 * Returns array of function names found in function pointer fields
 *
 * @param struct - Suite struct with function pointer fields
 * @returns Array of function names
 */
function extractSuiteFunctions(struct: SDKStruct): string[] {
  return struct.fields
    .filter((field) => field.isFunctionPointer)
    .map((field) => field.name);
}

/**
 * Determine suite category from name and struct
 *
 * Categories:
 * - effect: PF_* suites for effect plugins
 * - aegp: AEGP_* suites for general plugins
 * - gpu: GPU-related suites
 * - aeio: AEIO_* suites for I/O plugins
 * - drawbot: Drawbot rendering suites
 * - artisan: Artisan API suites
 *
 * @param suiteName - Base suite name
 * @param struct - Source struct
 * @returns Category string or undefined
 */
function determineSuiteCategory(
  suiteName: string,
  struct: SDKStruct
): string | undefined {
  const lower = suiteName.toLowerCase();

  // GPU suites (check first as it's more specific)
  if (lower.includes('gpu') || lower.includes('cuda') ||
      lower.includes('opencl') || lower.includes('metal')) {
    return 'gpu';
  }

  // AEGP suites (general plugin API)
  if (suiteName.startsWith('AEGP_')) {
    return 'aegp';
  }

  // AEIO suites (I/O plugins)
  if (suiteName.startsWith('AEIO_')) {
    return 'aeio';
  }

  // Drawbot suites
  if (lower.includes('drawbot')) {
    return 'drawbot';
  }

  // Artisan suites
  if (lower.includes('artisan')) {
    return 'artisan';
  }

  // Effect suites (PF_* prefix)
  if (suiteName.startsWith('PF_')) {
    return 'effect';
  }

  // Use struct category if nothing matched
  if (struct.category && struct.category !== 'suite') {
    return struct.category;
  }

  return 'suite';
}

/**
 * Group suites by base name (without version)
 *
 * Useful for finding all versions of a suite
 *
 * @param suites - Array of suites
 * @returns Map of base name to array of suites
 */
export function groupSuitesByName(suites: SDKSuite[]): Map<string, SDKSuite[]> {
  const groups = new Map<string, SDKSuite[]>();

  for (const suite of suites) {
    if (!groups.has(suite.name)) {
      groups.set(suite.name, []);
    }
    groups.get(suite.name)!.push(suite);
  }

  // Sort each group by version
  Array.from(groups.values()).forEach((group) => {
    group.sort((a, b) => a.version - b.version);
  });

  return groups;
}

/**
 * Get the latest version of each suite
 *
 * @param suites - Array of all suites
 * @returns Array of latest version suites only
 */
export function getLatestSuiteVersions(suites: SDKSuite[]): SDKSuite[] {
  const groups = groupSuitesByName(suites);
  const latest: SDKSuite[] = [];

  Array.from(groups.values()).forEach((group) => {
    // Group is already sorted by version, take the last one
    if (group.length > 0) {
      latest.push(group[group.length - 1]);
    }
  });

  return latest;
}

/**
 * Find suites by category
 *
 * @param suites - Array of all suites
 * @param category - Category to filter by
 * @returns Array of matching suites
 */
export function getSuitesByCategory(
  suites: SDKSuite[],
  category: string
): SDKSuite[] {
  return suites.filter((suite) => suite.category === category);
}

/**
 * Get suite statistics
 *
 * @param suites - Array of all suites
 * @returns Object with suite statistics
 */
export function getSuiteStats(suites: SDKSuite[]): {
  total: number;
  uniqueNames: number;
  byCategory: Map<string, number>;
  byVersion: Map<number, number>;
  avgFunctionsPerSuite: number;
  totalFunctions: number;
} {
  const uniqueNames = new Set<string>();
  const byCategory = new Map<string, number>();
  const byVersion = new Map<number, number>();
  let totalFunctions = 0;

  for (const suite of suites) {
    uniqueNames.add(suite.name);

    if (suite.category) {
      byCategory.set(suite.category, (byCategory.get(suite.category) || 0) + 1);
    }

    byVersion.set(suite.version, (byVersion.get(suite.version) || 0) + 1);

    totalFunctions += suite.functions.length;
  }

  return {
    total: suites.length,
    uniqueNames: uniqueNames.size,
    byCategory,
    byVersion,
    avgFunctionsPerSuite: suites.length > 0 ? totalFunctions / suites.length : 0,
    totalFunctions,
  };
}
