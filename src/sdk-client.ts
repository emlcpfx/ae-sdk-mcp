/**
 * After Effects SDK Schema Client
 * Loads and queries all SDK schema files
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import Fuse from 'fuse.js';

// Determine schema directory relative to this file
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
// In compiled code (dist/src), go up two levels; in source (src), go up one level
const SCHEMA_DIR = __dirname.includes('dist')
  ? join(__dirname, '..', '..', 'schema')
  : join(__dirname, '..', 'schema');

// Type definitions for schema entities
export interface Parameter {
  name: string;
  type: string;
  isConst?: boolean;
  isPointer?: boolean;
  direction?: 'in' | 'out' | 'inout';
  isArray?: boolean;
  arraySize?: string;
}

export interface FunctionDef {
  name: string;
  header: string;
  line: number;
  returnType: string;
  parameters: Parameter[];
  description?: string;
  suite?: string;
  suiteVersion?: number;
  callingConvention?: string;
  isCallback?: boolean;
  isUndoable?: boolean;
  category?: string;
}

export interface StructField {
  name: string;
  type: string;
  isPointer?: boolean;
  isFunctionPointer?: boolean;
  isArray?: boolean;
  arraySize?: string;
  description?: string;
}

export interface StructDef {
  name: string;
  header: string;
  line: number;
  fields: StructField[];
  isUnion?: boolean;
  isOpaque?: boolean;
  description?: string;
}

export interface EnumValue {
  name: string;
  value: string | number;
  numericValue: number;
  description?: string;
}

export interface EnumDef {
  name: string;
  header: string;
  line: number;
  values: EnumValue[];
  description?: string;
}

export interface SuiteDef {
  name: string;
  header: string;
  line: number;
  defineName: string;
  versionConstant: string;
  version: number;
  functions: string[];
  category?: string;
  description?: string;
}

export interface ConstantDef {
  name: string;
  value: string | number;
  type?: string;
  header: string;
  line: number;
  description?: string;
}

export interface TypedefDef {
  name: string;
  type: string;
  header: string;
  line: number;
  description?: string;
}

export interface CallbackDef extends FunctionDef {
  typedef?: string;
}

export interface CommandDef {
  name: string;
  value: number;
  description?: string;
  category?: string;
}

/**
 * SDK Client for loading and querying After Effects SDK schemas
 */
export class SDKClient {
  private functions: Map<string, FunctionDef>;
  private structs: Map<string, StructDef>;
  private enums: Map<string, EnumDef>;
  private suites: Map<string, SuiteDef>;
  private constants: Map<string, ConstantDef>;
  private typedefs: Map<string, TypedefDef>;
  private callbacks: Map<string, CallbackDef>;
  private commands: Map<string, CommandDef>;

  private functionSearch: Fuse<FunctionDef>;
  private structSearch: Fuse<StructDef>;
  private enumSearch: Fuse<EnumDef>;
  private suiteSearch: Fuse<SuiteDef>;

  constructor() {
    this.functions = new Map();
    this.structs = new Map();
    this.enums = new Map();
    this.suites = new Map();
    this.constants = new Map();
    this.typedefs = new Map();
    this.callbacks = new Map();
    this.commands = new Map();

    // Initialize Fuse instances (will be populated after loading)
    this.functionSearch = new Fuse([], {
      keys: ['name', 'description', 'suite', 'category'],
      threshold: 0.3,
    });
    this.structSearch = new Fuse([], {
      keys: ['name', 'description'],
      threshold: 0.3,
    });
    this.enumSearch = new Fuse([], {
      keys: ['name', 'description', 'values.name'],
      threshold: 0.3,
    });
    this.suiteSearch = new Fuse([], {
      keys: ['name', 'category', 'description', 'functions'],
      threshold: 0.3,
    });

    this.loadSchemas();
  }

  /**
   * Load all schema files
   */
  private loadSchemas(): void {
    try {
      // Load functions
      const functionsData = this.loadJSON<Record<string, FunctionDef>>('functions.json');
      for (const [key, func] of Object.entries(functionsData)) {
        this.functions.set(key, func);
      }

      // Load structs
      const structsData = this.loadJSON<Record<string, StructDef>>('structs.json');
      for (const [key, struct] of Object.entries(structsData)) {
        this.structs.set(key, struct);
      }

      // Load enums
      const enumsData = this.loadJSON<Record<string, EnumDef>>('enums.json');
      for (const [key, enumDef] of Object.entries(enumsData)) {
        this.enums.set(key, enumDef);
      }

      // Load suites
      const suitesData = this.loadJSON<Record<string, SuiteDef>>('suites.json');
      for (const [key, suite] of Object.entries(suitesData)) {
        this.suites.set(key, suite);
      }

      // Load constants
      const constantsData = this.loadJSON<Record<string, ConstantDef>>('constants.json');
      for (const [key, constant] of Object.entries(constantsData)) {
        this.constants.set(key, constant);
      }

      // Load typedefs
      const typedefsData = this.loadJSON<Record<string, TypedefDef>>('typedefs.json');
      for (const [key, typedef] of Object.entries(typedefsData)) {
        this.typedefs.set(key, typedef);
      }

      // Load callbacks
      const callbacksData = this.loadJSON<Record<string, CallbackDef>>('callbacks.json');
      for (const [key, callback] of Object.entries(callbacksData)) {
        this.callbacks.set(key, callback);
      }

      // Initialize search indices
      this.functionSearch = new Fuse(Array.from(this.functions.values()), {
        keys: ['name', 'description', 'suite', 'category'],
        threshold: 0.3,
      });

      this.structSearch = new Fuse(Array.from(this.structs.values()), {
        keys: ['name', 'description'],
        threshold: 0.3,
      });

      this.enumSearch = new Fuse(Array.from(this.enums.values()), {
        keys: ['name', 'description', 'values.name'],
        threshold: 0.3,
      });

      this.suiteSearch = new Fuse(Array.from(this.suites.values()), {
        keys: ['name', 'category', 'description', 'functions'],
        threshold: 0.3,
      });

      console.error(`Loaded ${this.functions.size} functions, ${this.structs.size} structs, ${this.enums.size} enums, ${this.suites.size} suites`);
    } catch (error) {
      console.error('Error loading schemas:', error);
      throw error;
    }
  }

  /**
   * Load and parse a JSON schema file
   */
  private loadJSON<T>(filename: string): T {
    const path = join(SCHEMA_DIR, filename);
    const content = readFileSync(path, 'utf-8');
    return JSON.parse(content);
  }

  /**
   * Get function definition by name
   */
  getFunction(name: string): FunctionDef | undefined {
    return this.functions.get(name);
  }

  /**
   * Get struct definition by name
   */
  getStruct(name: string): StructDef | undefined {
    return this.structs.get(name);
  }

  /**
   * Get enum definition by name
   */
  getEnum(name: string): EnumDef | undefined {
    return this.enums.get(name);
  }

  /**
   * Get suite definition by name
   */
  getSuite(name: string): SuiteDef | undefined {
    return this.suites.get(name);
  }

  /**
   * Get constant definition by name
   */
  getConstant(name: string): ConstantDef | undefined {
    return this.constants.get(name);
  }

  /**
   * Get typedef definition by name
   */
  getTypedef(name: string): TypedefDef | undefined {
    return this.typedefs.get(name);
  }

  /**
   * Get callback definition by name
   */
  getCallback(name: string): CallbackDef | undefined {
    return this.callbacks.get(name);
  }

  /**
   * Search functions by query string
   */
  searchFunctions(query: string, limit: number = 20): FunctionDef[] {
    const results = this.functionSearch.search(query, { limit });
    return results.map(r => r.item);
  }

  /**
   * Search structs by query string
   */
  searchStructs(query: string, limit: number = 20): StructDef[] {
    const results = this.structSearch.search(query, { limit });
    return results.map(r => r.item);
  }

  /**
   * Search enums by query string
   */
  searchEnums(query: string, limit: number = 20): EnumDef[] {
    const results = this.enumSearch.search(query, { limit });
    return results.map(r => r.item);
  }

  /**
   * Search suites by query string
   */
  searchSuites(query: string, limit: number = 20): SuiteDef[] {
    const results = this.suiteSearch.search(query, { limit });
    return results.map(r => r.item);
  }

  /**
   * Full-text search across all entities
   */
  search(query: string, limit: number = 20): {
    functions: FunctionDef[];
    structs: StructDef[];
    enums: EnumDef[];
    suites: SuiteDef[];
  } {
    return {
      functions: this.searchFunctions(query, limit),
      structs: this.searchStructs(query, limit),
      enums: this.searchEnums(query, limit),
      suites: this.searchSuites(query, limit),
    };
  }

  /**
   * List functions by category
   */
  listByCategory(category: string): FunctionDef[] {
    return Array.from(this.functions.values())
      .filter(f => f.category === category);
  }

  /**
   * List all functions, optionally filtered by suite
   */
  listFunctions(suite?: string, limit?: number): FunctionDef[] {
    let funcs = Array.from(this.functions.values());

    if (suite) {
      funcs = funcs.filter(f => f.suite === suite);
    }

    if (limit) {
      funcs = funcs.slice(0, limit);
    }

    return funcs;
  }

  /**
   * List all suites, optionally filtered by category
   */
  listSuites(category?: string): SuiteDef[] {
    let suites = Array.from(this.suites.values());

    if (category) {
      suites = suites.filter(s => s.category === category);
    }

    return suites;
  }

  /**
   * Get all categories
   */
  getCategories(): string[] {
    const categories = new Set<string>();

    for (const func of this.functions.values()) {
      if (func.category) {
        categories.add(func.category);
      }
    }

    for (const suite of this.suites.values()) {
      if (suite.category) {
        categories.add(suite.category);
      }
    }

    return Array.from(categories).sort();
  }

  /**
   * Get functions in a specific suite
   */
  getSuiteFunctions(suiteName: string): FunctionDef[] {
    const suite = this.getSuite(suiteName);
    if (!suite) {
      return [];
    }

    const functions: FunctionDef[] = [];
    for (const funcName of suite.functions) {
      const fullName = `${suiteName}::${funcName}`;
      const func = this.getFunction(fullName);
      if (func) {
        functions.push(func);
      }
    }

    return functions;
  }

  /**
   * Get all constants, optionally filtered by header
   */
  listConstants(header?: string): ConstantDef[] {
    let constants = Array.from(this.constants.values());

    if (header) {
      constants = constants.filter(c => c.header === header);
    }

    return constants;
  }

  /**
   * Get all typedefs
   */
  listTypedefs(): TypedefDef[] {
    return Array.from(this.typedefs.values());
  }

  /**
   * Get all callbacks
   */
  listCallbacks(): CallbackDef[] {
    return Array.from(this.callbacks.values());
  }

  /**
   * Get statistics about the loaded schemas
   */
  getStats(): {
    functions: number;
    structs: number;
    enums: number;
    suites: number;
    constants: number;
    typedefs: number;
    callbacks: number;
    categories: number;
  } {
    return {
      functions: this.functions.size,
      structs: this.structs.size,
      enums: this.enums.size,
      suites: this.suites.size,
      constants: this.constants.size,
      typedefs: this.typedefs.size,
      callbacks: this.callbacks.size,
      categories: this.getCategories().length,
    };
  }
}
