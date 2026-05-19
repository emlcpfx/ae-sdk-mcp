/**
 * Advanced Search and Statistics Tools for After Effects SDK
 * Provides fuzzy search, statistics, and relationship queries
 */

import Fuse from 'fuse.js';
import { SDKClient, FunctionDef, StructDef, EnumDef, SuiteDef, StructField, Parameter } from '../sdk-client.js';

// Type for search results with relevance scores
export interface SearchResult<T> {
  item: T;
  score: number;
  matches?: readonly any[];
}

// Statistics interfaces
export interface SDKStats {
  total: {
    functions: number;
    structs: number;
    enums: number;
    suites: number;
    constants: number;
    typedefs: number;
    callbacks: number;
  };
  byCategory: {
    [category: string]: {
      functions: number;
      structs: number;
      enums: number;
      suites: number;
    };
  };
  topCategories: Array<{ category: string; count: number }>;
  averages: {
    functionsPerSuite: number;
    parametersPerFunction: number;
    fieldsPerStruct: number;
    valuesPerEnum: number;
  };
}

export interface SuiteStats {
  name: string;
  category?: string;
  version: number;
  functionCount: number;
  functions: Array<{
    name: string;
    returnType: string;
    parameterCount: number;
    description?: string;
  }>;
  relatedStructs: string[];
  relatedEnums: string[];
}

export interface CategoryStats {
  category: string;
  functions: number;
  suites: number;
  suiteList: string[];
  topFunctions: Array<{ name: string; suite: string }>;
}

export interface RelatedEntities {
  entity: string;
  type: 'function' | 'struct' | 'enum' | 'suite';
  relatedFunctions: string[];
  relatedStructs: string[];
  relatedEnums: string[];
  relatedSuites: string[];
  usageExamples: string[];
}

/**
 * Advanced Search and Statistics Tools
 */
export class SearchTools {
  private client: SDKClient;
  private allSearchIndex: Fuse<any> | null = null;

  constructor(client: SDKClient) {
    this.client = client;
  }

  /**
   * Full-text fuzzy search across all SDK entities
   * Searches functions, structs, enums, and suites with relevance ranking
   */
  searchSDK(
    query: string,
    options?: {
      type?: 'function' | 'struct' | 'enum' | 'suite' | 'all';
      category?: string;
      limit?: number;
      threshold?: number;
    }
  ): {
    results: Array<SearchResult<any>>;
    totalResults: number;
    searchType: string;
  } {
    const limit = options?.limit || 20;
    const threshold = options?.threshold || 0.4;
    const searchType = options?.type || 'all';

    let results: Array<SearchResult<any>> = [];

    if (searchType === 'function' || searchType === 'all') {
      const funcs = this.searchFunctions(query, {
        category: options?.category,
        limit,
        threshold
      });
      results.push(...funcs.map(r => ({ ...r, item: { ...r.item, _type: 'function' } })));
    }

    if (searchType === 'struct' || searchType === 'all') {
      const structs = this.searchStructs(query, { limit, threshold });
      results.push(...structs.map(r => ({ ...r, item: { ...r.item, _type: 'struct' } })));
    }

    if (searchType === 'enum' || searchType === 'all') {
      const enums = this.searchEnums(query, { limit, threshold });
      results.push(...enums.map(r => ({ ...r, item: { ...r.item, _type: 'enum' } })));
    }

    if (searchType === 'suite' || searchType === 'all') {
      const suites = this.searchSuites(query, {
        category: options?.category,
        limit,
        threshold
      });
      results.push(...suites.map(r => ({ ...r, item: { ...r.item, _type: 'suite' } })));
    }

    // Sort by relevance score (lower is better in Fuse.js)
    results.sort((a, b) => (a.score || 0) - (b.score || 0));

    // Apply limit to combined results
    const limitedResults = results.slice(0, limit);

    return {
      results: limitedResults,
      totalResults: results.length,
      searchType: searchType === 'all' ? `all (${results.length} matches)` : searchType,
    };
  }

  /**
   * Search functions with advanced filtering
   */
  private searchFunctions(
    query: string,
    options?: { category?: string; limit?: number; threshold?: number }
  ): Array<SearchResult<FunctionDef>> {
    const functions = Array.from(this.getAllFunctions());

    // Pre-filter by category if specified
    const filtered = options?.category
      ? functions.filter(f => f.category === options.category)
      : functions;

    const fuse = new Fuse(filtered, {
      keys: [
        { name: 'name', weight: 2.0 },
        { name: 'description', weight: 1.5 },
        { name: 'suite', weight: 1.0 },
        { name: 'category', weight: 0.8 },
        { name: 'returnType', weight: 0.5 },
      ],
      threshold: options?.threshold || 0.4,
      includeScore: true,
      includeMatches: true,
      ignoreLocation: true,
      minMatchCharLength: 2,
    });

    const results = fuse.search(query, { limit: options?.limit || 20 });

    return results.map(r => ({
      item: r.item,
      score: r.score || 0,
      matches: r.matches,
    }));
  }

  /**
   * Search structs with fuzzy matching
   */
  private searchStructs(
    query: string,
    options?: { limit?: number; threshold?: number }
  ): Array<SearchResult<StructDef>> {
    const structs = Array.from(this.getAllStructs());

    const fuse = new Fuse(structs, {
      keys: [
        { name: 'name', weight: 2.0 },
        { name: 'description', weight: 1.5 },
        { name: 'fields.name', weight: 1.0 },
        { name: 'fields.type', weight: 0.8 },
      ],
      threshold: options?.threshold || 0.4,
      includeScore: true,
      includeMatches: true,
      ignoreLocation: true,
      minMatchCharLength: 2,
    });

    const results = fuse.search(query, { limit: options?.limit || 20 });

    return results.map(r => ({
      item: r.item,
      score: r.score || 0,
      matches: r.matches,
    }));
  }

  /**
   * Search enums with value matching
   */
  private searchEnums(
    query: string,
    options?: { limit?: number; threshold?: number }
  ): Array<SearchResult<EnumDef>> {
    const enums = Array.from(this.getAllEnums());

    const fuse = new Fuse(enums, {
      keys: [
        { name: 'name', weight: 2.0 },
        { name: 'description', weight: 1.5 },
        { name: 'values.name', weight: 1.2 },
        { name: 'values.description', weight: 1.0 },
      ],
      threshold: options?.threshold || 0.4,
      includeScore: true,
      includeMatches: true,
      ignoreLocation: true,
      minMatchCharLength: 2,
    });

    const results = fuse.search(query, { limit: options?.limit || 20 });

    return results.map(r => ({
      item: r.item,
      score: r.score || 0,
      matches: r.matches,
    }));
  }

  /**
   * Search suites with function matching
   */
  private searchSuites(
    query: string,
    options?: { category?: string; limit?: number; threshold?: number }
  ): Array<SearchResult<SuiteDef>> {
    const suites = Array.from(this.getAllSuites());

    // Pre-filter by category if specified
    const filtered = options?.category
      ? suites.filter(s => s.category === options.category)
      : suites;

    const fuse = new Fuse(filtered, {
      keys: [
        { name: 'name', weight: 2.0 },
        { name: 'description', weight: 1.5 },
        { name: 'category', weight: 1.0 },
        { name: 'functions', weight: 0.8 },
      ],
      threshold: options?.threshold || 0.4,
      includeScore: true,
      includeMatches: true,
      ignoreLocation: true,
      minMatchCharLength: 2,
    });

    const results = fuse.search(query, { limit: options?.limit || 20 });

    return results.map(r => ({
      item: r.item,
      score: r.score || 0,
      matches: r.matches,
    }));
  }

  /**
   * Get comprehensive SDK statistics
   */
  getSDKStats(): SDKStats {
    const functions = Array.from(this.getAllFunctions());
    const structs = Array.from(this.getAllStructs());
    const enums = Array.from(this.getAllEnums());
    const suites = Array.from(this.getAllSuites());
    const stats = this.client.getStats();

    // Calculate by category
    const byCategory: { [key: string]: any } = {};
    const categoryCounts = new Map<string, number>();

    for (const func of functions) {
      if (func.category) {
        if (!byCategory[func.category]) {
          byCategory[func.category] = { functions: 0, structs: 0, enums: 0, suites: 0 };
        }
        byCategory[func.category].functions++;
        categoryCounts.set(func.category, (categoryCounts.get(func.category) || 0) + 1);
      }
    }

    for (const suite of suites) {
      if (suite.category) {
        if (!byCategory[suite.category]) {
          byCategory[suite.category] = { functions: 0, structs: 0, enums: 0, suites: 0 };
        }
        byCategory[suite.category].suites++;
        categoryCounts.set(suite.category, (categoryCounts.get(suite.category) || 0) + 1);
      }
    }

    // Get top categories
    const topCategories = Array.from(categoryCounts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Calculate averages
    const totalParams = functions.reduce((sum, f) => sum + (f.parameters?.length || 0), 0);
    const totalFields = structs.reduce((sum, s) => sum + (s.fields?.length || 0), 0);
    const totalValues = enums.reduce((sum, e) => sum + (e.values?.length || 0), 0);

    return {
      total: {
        functions: stats.functions,
        structs: stats.structs,
        enums: stats.enums,
        suites: stats.suites,
        constants: stats.constants,
        typedefs: stats.typedefs,
        callbacks: stats.callbacks,
      },
      byCategory,
      topCategories,
      averages: {
        functionsPerSuite: stats.suites > 0 ? Math.round((stats.functions / stats.suites) * 10) / 10 : 0,
        parametersPerFunction: functions.length > 0 ? Math.round((totalParams / functions.length) * 10) / 10 : 0,
        fieldsPerStruct: structs.length > 0 ? Math.round((totalFields / structs.length) * 10) / 10 : 0,
        valuesPerEnum: enums.length > 0 ? Math.round((totalValues / enums.length) * 10) / 10 : 0,
      },
    };
  }

  /**
   * Get statistics for a specific suite
   */
  getSuiteStats(suiteName: string): SuiteStats | null {
    const suite = this.client.getSuite(suiteName);
    if (!suite) {
      return null;
    }

    const functions = this.client.getSuiteFunctions(suiteName);
    const relatedStructs = new Set<string>();
    const relatedEnums = new Set<string>();

    // Find related structs and enums from function parameters and return types
    for (const func of functions) {
      // Check return type
      const returnStruct = this.client.getStruct(func.returnType);
      const returnEnum = this.client.getEnum(func.returnType);

      if (returnStruct) relatedStructs.add(func.returnType);
      if (returnEnum) relatedEnums.add(func.returnType);

      // Check parameters
      for (const param of func.parameters || []) {
        const paramStruct = this.client.getStruct(param.type);
        const paramEnum = this.client.getEnum(param.type);

        if (paramStruct) relatedStructs.add(param.type);
        if (paramEnum) relatedEnums.add(param.type);
      }
    }

    return {
      name: suite.name,
      category: suite.category,
      version: suite.version,
      functionCount: functions.length,
      functions: functions.map(f => ({
        name: f.name,
        returnType: f.returnType,
        parameterCount: f.parameters?.length || 0,
        description: f.description,
      })),
      relatedStructs: Array.from(relatedStructs).sort(),
      relatedEnums: Array.from(relatedEnums).sort(),
    };
  }

  /**
   * Get statistics for a specific category
   */
  getCategoryStats(category: string): CategoryStats {
    const functions = Array.from(this.getAllFunctions()).filter(f => f.category === category);
    const suites = Array.from(this.getAllSuites()).filter(s => s.category === category);

    // Get top functions (first 10)
    const topFunctions = functions.slice(0, 10).map(f => ({
      name: f.name,
      suite: f.suite || 'standalone',
    }));

    return {
      category,
      functions: functions.length,
      suites: suites.length,
      suiteList: suites.map(s => s.name).sort(),
      topFunctions,
    };
  }

  /**
   * Find related entities for a given entity
   */
  getRelated(entityName: string): RelatedEntities | null {
    // Try to find the entity
    const func = this.client.getFunction(entityName);
    const struct = this.client.getStruct(entityName);
    const enumDef = this.client.getEnum(entityName);
    const suite = this.client.getSuite(entityName);

    if (!func && !struct && !enumDef && !suite) {
      return null;
    }

    const relatedFunctions = new Set<string>();
    const relatedStructs = new Set<string>();
    const relatedEnums = new Set<string>();
    const relatedSuites = new Set<string>();
    const usageExamples: string[] = [];

    let entityType: 'function' | 'struct' | 'enum' | 'suite';

    if (func) {
      entityType = 'function';

      // Related suite
      if (func.suite) {
        relatedSuites.add(func.suite);
      }

      // Related types from parameters and return type
      if (this.client.getStruct(func.returnType)) {
        relatedStructs.add(func.returnType);
      }
      if (this.client.getEnum(func.returnType)) {
        relatedEnums.add(func.returnType);
      }

      for (const param of func.parameters || []) {
        if (this.client.getStruct(param.type)) {
          relatedStructs.add(param.type);
        }
        if (this.client.getEnum(param.type)) {
          relatedEnums.add(param.type);
        }
      }

      // Usage example
      const paramStr = (func.parameters || []).map(p => `${p.type} ${p.name}`).join(', ');
      usageExamples.push(`${func.returnType} ${func.name}(${paramStr})`);
    } else if (struct) {
      entityType = 'struct';

      // Find functions that use this struct
      const functions = Array.from(this.getAllFunctions());
      for (const f of functions) {
        // Check return type
        if (f.returnType === entityName) {
          relatedFunctions.add(f.name);
        }

        // Check parameters
        for (const param of f.parameters || []) {
          if (param.type === entityName) {
            relatedFunctions.add(f.name);
          }
        }
      }

      // Related types from fields
      for (const field of struct.fields || []) {
        if (this.client.getStruct(field.type)) {
          relatedStructs.add(field.type);
        }
        if (this.client.getEnum(field.type)) {
          relatedEnums.add(field.type);
        }
      }

      // Usage examples (field declarations)
      for (const field of (struct.fields || []).slice(0, 5)) {
        usageExamples.push(`${field.type} ${field.name}${field.isArray ? '[]' : ''}`);
      }
    } else if (enumDef) {
      entityType = 'enum';

      // Find functions that use this enum
      const functions = Array.from(this.getAllFunctions());
      for (const f of functions) {
        // Check return type
        if (f.returnType === entityName) {
          relatedFunctions.add(f.name);
        }

        // Check parameters
        for (const param of f.parameters || []) {
          if (param.type === entityName) {
            relatedFunctions.add(f.name);
          }
        }
      }

      // Usage examples (enum values)
      for (const value of (enumDef.values || []).slice(0, 5)) {
        usageExamples.push(`${value.name} = ${value.value}${value.description ? ` // ${value.description}` : ''}`);
      }
    } else if (suite) {
      entityType = 'suite';

      // Get all functions in this suite
      const suiteFunctions = this.client.getSuiteFunctions(entityName);
      for (const f of suiteFunctions) {
        relatedFunctions.add(f.name);

        // Related types
        if (this.client.getStruct(f.returnType)) {
          relatedStructs.add(f.returnType);
        }
        if (this.client.getEnum(f.returnType)) {
          relatedEnums.add(f.returnType);
        }

        for (const param of f.parameters || []) {
          if (this.client.getStruct(param.type)) {
            relatedStructs.add(param.type);
          }
          if (this.client.getEnum(param.type)) {
            relatedEnums.add(param.type);
          }
        }
      }

      // Usage examples (function names)
      usageExamples.push(...suiteFunctions.slice(0, 5).map(f => f.name));
    } else {
      return null;
    }

    return {
      entity: entityName,
      type: entityType,
      relatedFunctions: Array.from(relatedFunctions).sort(),
      relatedStructs: Array.from(relatedStructs).sort(),
      relatedEnums: Array.from(relatedEnums).sort(),
      relatedSuites: Array.from(relatedSuites).sort(),
      usageExamples,
    };
  }

  /**
   * Find functions that use a specific struct
   */
  findFunctionsUsingStruct(structName: string): Array<{
    function: string;
    usage: 'return' | 'parameter';
    parameterName?: string;
  }> {
    const struct = this.client.getStruct(structName);
    if (!struct) {
      return [];
    }

    const results: Array<{ function: string; usage: 'return' | 'parameter'; parameterName?: string }> = [];
    const functions = Array.from(this.getAllFunctions());

    for (const func of functions) {
      // Check return type
      if (func.returnType === structName) {
        results.push({
          function: func.name,
          usage: 'return',
        });
      }

      // Check parameters
      for (const param of func.parameters || []) {
        if (param.type === structName) {
          results.push({
            function: func.name,
            usage: 'parameter',
            parameterName: param.name,
          });
        }
      }
    }

    return results;
  }

  /**
   * Find all struct fields of a specific type
   */
  findStructFieldsByType(typeName: string): Array<{
    struct: string;
    field: string;
    fieldType: string;
    isPointer: boolean;
    isArray: boolean;
  }> {
    const results: Array<{
      struct: string;
      field: string;
      fieldType: string;
      isPointer: boolean;
      isArray: boolean;
    }> = [];

    const structs = Array.from(this.getAllStructs());

    for (const struct of structs) {
      for (const field of struct.fields || []) {
        if (field.type === typeName || field.type.includes(typeName)) {
          results.push({
            struct: struct.name,
            field: field.name,
            fieldType: field.type,
            isPointer: field.isPointer || false,
            isArray: field.isArray || false,
          });
        }
      }
    }

    return results;
  }

  /**
   * Find functions by return type
   */
  findFunctionsByReturnType(returnType: string): FunctionDef[] {
    const functions = Array.from(this.getAllFunctions());
    return functions.filter(f => f.returnType === returnType);
  }

  /**
   * Find functions by parameter type
   */
  findFunctionsByParameterType(paramType: string): Array<{
    function: FunctionDef;
    parameters: Parameter[];
  }> {
    const results: Array<{ function: FunctionDef; parameters: Parameter[] }> = [];
    const functions = Array.from(this.getAllFunctions());

    for (const func of functions) {
      const matchingParams = (func.parameters || []).filter(p => p.type === paramType);
      if (matchingParams.length > 0) {
        results.push({
          function: func,
          parameters: matchingParams,
        });
      }
    }

    return results;
  }

  /**
   * Get type dependencies (what types does a struct/function depend on)
   */
  getTypeDependencies(entityName: string): {
    entity: string;
    dependencies: string[];
    dependencyCount: number;
  } | null {
    const struct = this.client.getStruct(entityName);
    const func = this.client.getFunction(entityName);

    if (!struct && !func) {
      return null;
    }

    const dependencies = new Set<string>();

    if (struct) {
      for (const field of struct.fields || []) {
        dependencies.add(field.type);
      }
    } else if (func) {
      dependencies.add(func.returnType);
      for (const param of func.parameters || []) {
        dependencies.add(param.type);
      }
    }

    return {
      entity: entityName,
      dependencies: Array.from(dependencies).sort(),
      dependencyCount: dependencies.size,
    };
  }

  // Helper methods to access private SDK client data
  private getAllFunctions(): IterableIterator<FunctionDef> {
    return (this.client as any).functions.values();
  }

  private getAllStructs(): IterableIterator<StructDef> {
    return (this.client as any).structs.values();
  }

  private getAllEnums(): IterableIterator<EnumDef> {
    return (this.client as any).enums.values();
  }

  private getAllSuites(): IterableIterator<SuiteDef> {
    return (this.client as any).suites.values();
  }
}
