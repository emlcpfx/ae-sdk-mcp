# AE SDK Enum Extractor

Comprehensive enum parser for the After Effects SDK that handles all enum patterns found across 150+ enums.

## Features

### Supported Patterns

1. **Simple Anonymous Enum**
```cpp
enum {
    PF_Cmd_ABOUT = 0,
    PF_Cmd_GLOBAL_SETUP,  // auto-increment
    PF_Cmd_PARAMS_SETUP = 2
};
```

2. **Typedef Enum**
```cpp
typedef enum {
    PF_GPU_Framework_NONE = 0,
    PF_GPU_Framework_CUDA,
    PF_GPU_Framework_OPENCL,
    PF_GPU_Framework_METAL
} PF_GPU_Framework;
```

3. **Named Enum**
```cpp
enum PF_Quality {
    PF_Quality_LO = 1,
    PF_Quality_HI = 2
};
```

4. **Bit Flags (Hex Values)**
```cpp
enum {
    PF_OutFlag_DEEP_COLOR_AWARE = 0x02000000,  // 1 << 25
    PF_OutFlag_PIX_INDEPENDENT = 0x00000400    // 1 << 10
};
```

5. **Bit Shift Operations**
```cpp
enum {
    PF_OutFlag_I_DO_DIALOG = 1 << 0,
    PF_OutFlag_I_AM_OBSOLETE = 1 << 1,
    PF_OutFlag_RESERVED6 = 1 << 6
};
```

### Capabilities

- **Expression Evaluation**: Evaluates numeric expressions including:
  - Decimal numbers: `42`, `100`
  - Hexadecimal: `0x02000000`, `0xFF`
  - Octal: `0777`
  - Bit shifts: `1 << 25`, `value >> 2`
  - Arithmetic: `10 + 5`, `1024 * 2`
  - Bitwise ops: `0x01 | 0x02`, `val & mask`

- **Auto-increment**: Tracks value increments for unnamed values
- **Comment Extraction**: Captures inline and preceding comments
- **Flag Detection**: Automatically detects bit flag enums based on:
  - Hex values
  - Bit shift operations
  - Power-of-two values

- **Category Detection**: Identifies enum categories:
  - `command` - PF_Cmd_*
  - `outflag` - PF_OutFlag_*
  - `inflag` - PF_InFlag_*
  - `gpu` - GPU-related enums
  - `aeio` - AEIO_* enums
  - `aegp` - AEGP_* enums
  - `quality` - Quality settings
  - `parameter` - Parameter types
  - `error` - Error codes
  - And more...

- **Name Generation**: For anonymous enums, generates names from first value
  - `PF_Cmd_ABOUT` → `PF_Cmd`
  - `PF_OutFlag_NONE` → `PF_OutFlag`

## Usage

```typescript
import { Lexer } from '../lexer';
import { extractEnums } from './enums';

const code = `
enum {
    PF_Cmd_ABOUT = 0,
    PF_Cmd_GLOBAL_SETUP,
    PF_Cmd_PARAMS_SETUP = 2
};
`;

const lexer = new Lexer(code);
const tokens = lexer.tokenize();
const enums = extractEnums(tokens, 'AE_Effect.h');

// enums[0] = {
//   name: "PF_Cmd",
//   header: "AE_Effect.h",
//   line: 2,
//   values: [
//     { name: "PF_Cmd_ABOUT", value: "0", numericValue: 0 },
//     { name: "PF_Cmd_GLOBAL_SETUP", value: 1, numericValue: 1 },
//     { name: "PF_Cmd_PARAMS_SETUP", value: "2", numericValue: 2 }
//   ],
//   isFlags: false,
//   category: "command"
// }
```

## Return Type

```typescript
interface SDKEnum {
  name: string;              // Enum name (generated if anonymous)
  header: string;            // Source header file
  line: number;              // Starting line number
  description?: string;      // From comments
  baseType?: string;         // For typedef enums
  values: SDKEnumValue[];    // All enum values
  isFlags?: boolean;         // True for bit flags
  category?: string;         // Detected category
}

interface SDKEnumValue {
  name: string;              // Value name
  value: number | string;    // Raw value or expression
  numericValue?: number;     // Evaluated numeric value
  description?: string;      // From comments
  deprecatedIn?: string;     // Version deprecated
  addedIn?: string;          // Version added
}
```

## Testing

Run the test suite:

```bash
# Basic tests (5 patterns)
npx tsx enums.test.ts

# Advanced tests (real SDK patterns)
npx tsx enums.advanced.test.ts
```

## Robustness

The extractor has been designed to handle:
- 150+ enums across all AE SDK headers
- Nested preprocessor directives
- Complex bit manipulation expressions
- Mixed hex and decimal values
- Negative values (error codes)
- Large bit shifts (up to 1 << 31)
- Comments in various positions
- Inconsistent formatting

## Known Limitations

- Expression evaluation is limited to basic arithmetic and bitwise operations
- Does not evaluate macro-based values (e.g., `SOME_MACRO << 5`)
- Complex expressions with function calls are not supported
- Assumes standard C/C++ enum syntax

## Future Enhancements

- [ ] Macro value resolution
- [ ] Cross-reference enum values used in other enums
- [ ] Detect deprecated values from comments
- [ ] Track version history (addedIn, deprecatedIn)
- [ ] Generate enum documentation
