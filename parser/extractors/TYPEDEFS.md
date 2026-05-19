# After Effects SDK Typedef Extractor

Comprehensive typedef parser that handles all typedef patterns and builds complete type resolution chains.

## Features

- Pattern Recognition for all typedef types (simple, pointer, function pointer, array)
- Type Resolution following typedef chains (PF_Err -> A_long -> long)
- Platform-specific typedef tracking (Windows/Mac/Linux)
- Documentation extraction from comments
- Array size detection
- Circular reference protection

## Supported Patterns

1. Simple typedefs: `typedef long A_long;`
2. Pointer typedefs: `typedef void* PF_ProgPtr;`
3. Function pointers: `typedef A_Err (*PF_CallbackFunc)(PF_InData* in_data);`
4. Array typedefs: `typedef A_long PF_Fixed[4];`
5. Typedef chains: `typedef A_long PF_Err;` where A_long is also a typedef
6. Platform-specific: `#ifdef AE_OS_WIN ... #else ... #endif`

## Usage

```typescript
import { Lexer } from '../lexer.ts';
import { extractTypedefs, buildTypedefResolutionMap, resolveTypedef } from './typedefs.ts';

const lexer = new Lexer(headerSource);
const tokens = lexer.tokenize();
const typedefs = extractTypedefs(tokens, 'AE_Effect.h');

// Build resolution map
const typedefMap = buildTypedefResolutionMap(typedefs);

// Resolve a type
const resolved = resolveTypedef('PF_Err', typedefMap); // returns "long"
```

## Testing

Run tests with:
```bash
npx tsx parser/extractors/typedefs.test.ts
```

All tests pass successfully, validating:
- Simple typedef parsing
- Pointer type detection
- Function pointer signatures
- Array size extraction
- Typedef chain resolution
- Platform-specific handling
- Circular reference protection
