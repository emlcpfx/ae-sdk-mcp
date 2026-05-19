/**
 * C/C++ Header Lexer for After Effects SDK
 *
 * Tokenizes C header files while preserving:
 * - Comments (both block and line) for documentation extraction
 * - Preprocessor directives (#define, #ifdef, etc.)
 * - All language constructs (structs, enums, typedefs, function pointers)
 */

export enum TokenType {
  // Literals
  IDENTIFIER = 'IDENTIFIER',
  NUMBER = 'NUMBER',
  STRING = 'STRING',
  CHAR = 'CHAR',

  // Comments (preserved for documentation)
  BLOCK_COMMENT = 'BLOCK_COMMENT',
  LINE_COMMENT = 'LINE_COMMENT',

  // Preprocessor
  HASH = 'HASH',
  DEFINE = 'DEFINE',
  IFDEF = 'IFDEF',
  IFNDEF = 'IFNDEF',
  ENDIF = 'ENDIF',
  ELSE = 'ELSE',
  ELIF = 'ELIF',
  INCLUDE = 'INCLUDE',
  PRAGMA = 'PRAGMA',
  UNDEF = 'UNDEF',
  IF = 'IF',

  // Keywords
  STRUCT = 'STRUCT',
  UNION = 'UNION',
  ENUM = 'ENUM',
  TYPEDEF = 'TYPEDEF',
  CONST = 'CONST',
  STATIC = 'STATIC',
  EXTERN = 'EXTERN',
  INLINE = 'INLINE',
  VOLATILE = 'VOLATILE',
  SIGNED = 'SIGNED',
  UNSIGNED = 'UNSIGNED',
  VOID = 'VOID',
  CHAR_KW = 'CHAR_KW',
  SHORT = 'SHORT',
  INT = 'INT',
  LONG = 'LONG',
  FLOAT = 'FLOAT',
  DOUBLE = 'DOUBLE',

  // Punctuation
  SEMICOLON = 'SEMICOLON',
  COLON = 'COLON',
  COMMA = 'COMMA',
  DOT = 'DOT',
  ARROW = 'ARROW',
  STAR = 'STAR',
  AMPERSAND = 'AMPERSAND',
  LPAREN = 'LPAREN',
  RPAREN = 'RPAREN',
  LBRACE = 'LBRACE',
  RBRACE = 'RBRACE',
  LBRACKET = 'LBRACKET',
  RBRACKET = 'RBRACKET',
  EQUALS = 'EQUALS',
  PLUS = 'PLUS',
  MINUS = 'MINUS',
  SLASH = 'SLASH',
  PERCENT = 'PERCENT',
  PIPE = 'PIPE',
  CARET = 'CARET',
  TILDE = 'TILDE',
  EXCLAMATION = 'EXCLAMATION',
  QUESTION = 'QUESTION',
  LT = 'LT',
  GT = 'GT',
  LSHIFT = 'LSHIFT',
  RSHIFT = 'RSHIFT',
  DOUBLE_COLON = 'DOUBLE_COLON',
  ELLIPSIS = 'ELLIPSIS',

  // Special
  EOF = 'EOF',
  NEWLINE = 'NEWLINE',
  WHITESPACE = 'WHITESPACE',
  UNKNOWN = 'UNKNOWN',
}

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
  // For comments, preserve the full text for documentation extraction
  raw?: string;
}

export interface LexerOptions {
  preserveWhitespace?: boolean;
  preserveNewlines?: boolean;
  preserveComments?: boolean;
}

const KEYWORDS: Record<string, TokenType> = {
  'struct': TokenType.STRUCT,
  'union': TokenType.UNION,
  'enum': TokenType.ENUM,
  'typedef': TokenType.TYPEDEF,
  'const': TokenType.CONST,
  'static': TokenType.STATIC,
  'extern': TokenType.EXTERN,
  'inline': TokenType.INLINE,
  '__inline': TokenType.INLINE,
  '__inline__': TokenType.INLINE,
  'volatile': TokenType.VOLATILE,
  'signed': TokenType.SIGNED,
  'unsigned': TokenType.UNSIGNED,
  'void': TokenType.VOID,
  'char': TokenType.CHAR_KW,
  'short': TokenType.SHORT,
  'int': TokenType.INT,
  'long': TokenType.LONG,
  'float': TokenType.FLOAT,
  'double': TokenType.DOUBLE,
};

const PREPROCESSOR_KEYWORDS: Record<string, TokenType> = {
  'define': TokenType.DEFINE,
  'ifdef': TokenType.IFDEF,
  'ifndef': TokenType.IFNDEF,
  'endif': TokenType.ENDIF,
  'else': TokenType.ELSE,
  'elif': TokenType.ELIF,
  'include': TokenType.INCLUDE,
  'pragma': TokenType.PRAGMA,
  'undef': TokenType.UNDEF,
  'if': TokenType.IF,
};

export class Lexer {
  private source: string;
  private pos: number = 0;
  private line: number = 1;
  private column: number = 1;
  private options: LexerOptions;

  constructor(source: string, options: LexerOptions = {}) {
    this.source = source;
    this.options = {
      preserveWhitespace: false,
      preserveNewlines: false,
      preserveComments: true, // Always preserve for doc extraction
      ...options,
    };
  }

  private peek(offset: number = 0): string {
    return this.source[this.pos + offset] ?? '';
  }

  private advance(): string {
    const char = this.source[this.pos++];
    if (char === '\n') {
      this.line++;
      this.column = 1;
    } else {
      this.column++;
    }
    return char;
  }

  private match(expected: string): boolean {
    if (this.peek() === expected) {
      this.advance();
      return true;
    }
    return false;
  }

  private isAtEnd(): boolean {
    return this.pos >= this.source.length;
  }

  private isDigit(char: string): boolean {
    return char >= '0' && char <= '9';
  }

  private isAlpha(char: string): boolean {
    return (char >= 'a' && char <= 'z') ||
           (char >= 'A' && char <= 'Z') ||
           char === '_';
  }

  private isAlphaNumeric(char: string): boolean {
    return this.isAlpha(char) || this.isDigit(char);
  }

  private isHexDigit(char: string): boolean {
    return this.isDigit(char) ||
           (char >= 'a' && char <= 'f') ||
           (char >= 'A' && char <= 'F');
  }

  private skipWhitespace(): Token | null {
    const startLine = this.line;
    const startColumn = this.column;
    let value = '';

    while (!this.isAtEnd()) {
      const char = this.peek();
      if (char === ' ' || char === '\t' || char === '\r') {
        value += this.advance();
      } else if (char === '\n') {
        if (this.options.preserveNewlines) {
          break; // Let newline be its own token
        }
        value += this.advance();
      } else {
        break;
      }
    }

    if (value && this.options.preserveWhitespace) {
      return {
        type: TokenType.WHITESPACE,
        value,
        line: startLine,
        column: startColumn,
      };
    }

    return null;
  }

  private readBlockComment(): Token {
    const startLine = this.line;
    const startColumn = this.column;
    let value = '/*';

    this.advance(); // consume *
    this.advance(); // consume /... wait, we already consumed / before calling this

    // Actually, let's reset - the caller consumed '/', we need to consume '*'
    // and then read until '*/'

    while (!this.isAtEnd()) {
      if (this.peek() === '*' && this.peek(1) === '/') {
        value += this.advance(); // *
        value += this.advance(); // /
        break;
      }
      value += this.advance();
    }

    return {
      type: TokenType.BLOCK_COMMENT,
      value,
      line: startLine,
      column: startColumn,
      raw: value,
    };
  }

  private readLineComment(): Token {
    const startLine = this.line;
    const startColumn = this.column;
    let value = '//';

    while (!this.isAtEnd() && this.peek() !== '\n') {
      value += this.advance();
    }

    return {
      type: TokenType.LINE_COMMENT,
      value,
      line: startLine,
      column: startColumn,
      raw: value,
    };
  }

  private readString(quote: string): Token {
    const startLine = this.line;
    const startColumn = this.column;
    let value = '';

    this.advance(); // consume opening quote

    while (!this.isAtEnd() && this.peek() !== quote) {
      if (this.peek() === '\\') {
        value += this.advance(); // backslash
        if (!this.isAtEnd()) {
          value += this.advance(); // escaped char
        }
      } else if (this.peek() === '\n') {
        break; // Unterminated string
      } else {
        value += this.advance();
      }
    }

    if (this.peek() === quote) {
      this.advance(); // consume closing quote
    }

    return {
      type: quote === '"' ? TokenType.STRING : TokenType.CHAR,
      value,
      line: startLine,
      column: startColumn,
    };
  }

  private readNumber(): Token {
    const startLine = this.line;
    const startColumn = this.column;
    let value = '';

    // Check for hex
    if (this.peek() === '0' && (this.peek(1) === 'x' || this.peek(1) === 'X')) {
      value += this.advance(); // 0
      value += this.advance(); // x
      while (this.isHexDigit(this.peek())) {
        value += this.advance();
      }
    } else {
      // Decimal or octal
      while (this.isDigit(this.peek())) {
        value += this.advance();
      }

      // Check for float
      if (this.peek() === '.' && this.isDigit(this.peek(1))) {
        value += this.advance(); // .
        while (this.isDigit(this.peek())) {
          value += this.advance();
        }
      }

      // Check for exponent
      if (this.peek() === 'e' || this.peek() === 'E') {
        value += this.advance();
        if (this.peek() === '+' || this.peek() === '-') {
          value += this.advance();
        }
        while (this.isDigit(this.peek())) {
          value += this.advance();
        }
      }
    }

    // Consume suffixes (L, U, F, etc.)
    while (this.isAlpha(this.peek())) {
      value += this.advance();
    }

    return {
      type: TokenType.NUMBER,
      value,
      line: startLine,
      column: startColumn,
    };
  }

  private readIdentifier(): Token {
    const startLine = this.line;
    const startColumn = this.column;
    let value = '';

    while (this.isAlphaNumeric(this.peek())) {
      value += this.advance();
    }

    // Check if it's a keyword
    const keyword = KEYWORDS[value];
    if (keyword) {
      return {
        type: keyword,
        value,
        line: startLine,
        column: startColumn,
      };
    }

    return {
      type: TokenType.IDENTIFIER,
      value,
      line: startLine,
      column: startColumn,
    };
  }

  private readPreprocessorDirective(): Token {
    const startLine = this.line;
    const startColumn = this.column;

    // Skip whitespace after #
    while (this.peek() === ' ' || this.peek() === '\t') {
      this.advance();
    }

    // Read directive name
    let directive = '';
    while (this.isAlpha(this.peek())) {
      directive += this.advance();
    }

    const ppType = PREPROCESSOR_KEYWORDS[directive];
    if (ppType) {
      return {
        type: ppType,
        value: directive,
        line: startLine,
        column: startColumn,
      };
    }

    return {
      type: TokenType.HASH,
      value: '#' + directive,
      line: startLine,
      column: startColumn,
    };
  }

  nextToken(): Token {
    // Skip whitespace (optionally preserving)
    const ws = this.skipWhitespace();
    if (ws) return ws;

    if (this.isAtEnd()) {
      return {
        type: TokenType.EOF,
        value: '',
        line: this.line,
        column: this.column,
      };
    }

    const startLine = this.line;
    const startColumn = this.column;
    const char = this.advance();

    // Newline
    if (char === '\n') {
      if (this.options.preserveNewlines) {
        return {
          type: TokenType.NEWLINE,
          value: '\n',
          line: startLine,
          column: startColumn,
        };
      }
      return this.nextToken();
    }

    // Comments
    if (char === '/') {
      if (this.peek() === '*') {
        this.advance(); // consume *
        let value = '/*';
        while (!this.isAtEnd()) {
          if (this.peek() === '*' && this.peek(1) === '/') {
            value += this.advance(); // *
            value += this.advance(); // /
            break;
          }
          value += this.advance();
        }
        const token: Token = {
          type: TokenType.BLOCK_COMMENT,
          value,
          line: startLine,
          column: startColumn,
          raw: value,
        };
        if (this.options.preserveComments) {
          return token;
        }
        return this.nextToken();
      }
      if (this.peek() === '/') {
        this.advance(); // consume second /
        let value = '//';
        while (!this.isAtEnd() && this.peek() !== '\n') {
          value += this.advance();
        }
        const token: Token = {
          type: TokenType.LINE_COMMENT,
          value,
          line: startLine,
          column: startColumn,
          raw: value,
        };
        if (this.options.preserveComments) {
          return token;
        }
        return this.nextToken();
      }
      return {
        type: TokenType.SLASH,
        value: '/',
        line: startLine,
        column: startColumn,
      };
    }

    // Preprocessor
    if (char === '#') {
      return this.readPreprocessorDirective();
    }

    // Strings and chars
    if (char === '"') {
      let value = '';
      while (!this.isAtEnd() && this.peek() !== '"') {
        if (this.peek() === '\\') {
          value += this.advance();
          if (!this.isAtEnd()) value += this.advance();
        } else if (this.peek() === '\n') {
          break;
        } else {
          value += this.advance();
        }
      }
      if (this.peek() === '"') this.advance();
      return {
        type: TokenType.STRING,
        value,
        line: startLine,
        column: startColumn,
      };
    }

    if (char === "'") {
      let value = '';
      while (!this.isAtEnd() && this.peek() !== "'") {
        if (this.peek() === '\\') {
          value += this.advance();
          if (!this.isAtEnd()) value += this.advance();
        } else {
          value += this.advance();
        }
      }
      if (this.peek() === "'") this.advance();
      return {
        type: TokenType.CHAR,
        value,
        line: startLine,
        column: startColumn,
      };
    }

    // Numbers
    if (this.isDigit(char)) {
      let value = char;

      // Check for hex
      if (char === '0' && (this.peek() === 'x' || this.peek() === 'X')) {
        value += this.advance(); // x
        while (this.isHexDigit(this.peek())) {
          value += this.advance();
        }
      } else {
        while (this.isDigit(this.peek())) {
          value += this.advance();
        }
        if (this.peek() === '.' && this.isDigit(this.peek(1))) {
          value += this.advance();
          while (this.isDigit(this.peek())) {
            value += this.advance();
          }
        }
        if (this.peek() === 'e' || this.peek() === 'E') {
          value += this.advance();
          if (this.peek() === '+' || this.peek() === '-') {
            value += this.advance();
          }
          while (this.isDigit(this.peek())) {
            value += this.advance();
          }
        }
      }
      // Suffixes
      while (this.isAlpha(this.peek())) {
        value += this.advance();
      }

      return {
        type: TokenType.NUMBER,
        value,
        line: startLine,
        column: startColumn,
      };
    }

    // Identifiers and keywords
    if (this.isAlpha(char)) {
      let value = char;
      while (this.isAlphaNumeric(this.peek())) {
        value += this.advance();
      }

      const keyword = KEYWORDS[value];
      return {
        type: keyword ?? TokenType.IDENTIFIER,
        value,
        line: startLine,
        column: startColumn,
      };
    }

    // Multi-char operators
    if (char === '-' && this.peek() === '>') {
      this.advance();
      return { type: TokenType.ARROW, value: '->', line: startLine, column: startColumn };
    }
    if (char === ':' && this.peek() === ':') {
      this.advance();
      return { type: TokenType.DOUBLE_COLON, value: '::', line: startLine, column: startColumn };
    }
    if (char === '<' && this.peek() === '<') {
      this.advance();
      return { type: TokenType.LSHIFT, value: '<<', line: startLine, column: startColumn };
    }
    if (char === '>' && this.peek() === '>') {
      this.advance();
      return { type: TokenType.RSHIFT, value: '>>', line: startLine, column: startColumn };
    }
    if (char === '.' && this.peek() === '.' && this.peek(1) === '.') {
      this.advance();
      this.advance();
      return { type: TokenType.ELLIPSIS, value: '...', line: startLine, column: startColumn };
    }

    // Single-char tokens
    const singleCharTokens: Record<string, TokenType> = {
      ';': TokenType.SEMICOLON,
      ':': TokenType.COLON,
      ',': TokenType.COMMA,
      '.': TokenType.DOT,
      '*': TokenType.STAR,
      '&': TokenType.AMPERSAND,
      '(': TokenType.LPAREN,
      ')': TokenType.RPAREN,
      '{': TokenType.LBRACE,
      '}': TokenType.RBRACE,
      '[': TokenType.LBRACKET,
      ']': TokenType.RBRACKET,
      '=': TokenType.EQUALS,
      '+': TokenType.PLUS,
      '-': TokenType.MINUS,
      '%': TokenType.PERCENT,
      '|': TokenType.PIPE,
      '^': TokenType.CARET,
      '~': TokenType.TILDE,
      '!': TokenType.EXCLAMATION,
      '?': TokenType.QUESTION,
      '<': TokenType.LT,
      '>': TokenType.GT,
    };

    const tokenType = singleCharTokens[char];
    if (tokenType) {
      return {
        type: tokenType,
        value: char,
        line: startLine,
        column: startColumn,
      };
    }

    return {
      type: TokenType.UNKNOWN,
      value: char,
      line: startLine,
      column: startColumn,
    };
  }

  tokenize(): Token[] {
    const tokens: Token[] = [];

    while (true) {
      const token = this.nextToken();
      tokens.push(token);
      if (token.type === TokenType.EOF) {
        break;
      }
    }

    return tokens;
  }
}

/**
 * Extract documentation from a comment token
 * Handles AE SDK comment conventions:
 * - >> input param
 * - << output param
 * - <> in/out param
 * - UNDOABLE
 * - frozen in AE X.X
 */
export function extractDocFromComment(comment: string): {
  text: string;
  annotations: {
    direction?: 'in' | 'out' | 'inout';
    undoable?: boolean;
    frozenIn?: string;
  };
} {
  const annotations: {
    direction?: 'in' | 'out' | 'inout';
    undoable?: boolean;
    frozenIn?: string;
  } = {};

  // Remove comment delimiters
  let text = comment
    .replace(/^\/\*+\s*/, '')
    .replace(/\s*\*+\/$/, '')
    .replace(/^\/\/\s*/, '')
    .trim();

  // Check for direction annotations
  if (text.startsWith('>>')) {
    annotations.direction = 'in';
    text = text.slice(2).trim();
  } else if (text.startsWith('<<')) {
    annotations.direction = 'out';
    text = text.slice(2).trim();
  } else if (text.startsWith('<>')) {
    annotations.direction = 'inout';
    text = text.slice(2).trim();
  }

  // Check for UNDOABLE
  if (text.includes('UNDOABLE')) {
    annotations.undoable = true;
    text = text.replace(/UNDOABLE/g, '').trim();
  }

  // Check for frozen in version
  const frozenMatch = text.match(/frozen in AE\s+([\d.]+)/i);
  if (frozenMatch) {
    annotations.frozenIn = frozenMatch[1];
  }

  return { text, annotations };
}

/**
 * Convenience function to tokenize source code
 */
export function tokenize(source: string, filename: string = 'unknown'): Token[] {
  const lexer = new Lexer(source);
  return lexer.tokenize();
}
