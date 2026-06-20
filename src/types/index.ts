// ==================== ファイル ====================
export interface CodeFile {
  path: string;       // ルートからの相対パス
  name: string;       // ファイル名
  language: string;   // 言語識別子 (c, cpp, python...)
  content: string;    // ファイル内容
  size: number;       // バイト数
  lineCount: number;
}

export interface LoadProgress {
  loaded: number;
  skipped: number;
  current: string;
}

// ==================== 検索 ====================
export interface SearchResult {
  file: CodeFile;
  score: number;
  excerpts: CodeExcerpt[];
}

export interface CodeExcerpt {
  startLine: number;
  lines: string[];
}

// ==================== チャット ====================
export type Role = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  referencedPaths?: string[];
  timestamp: string;
}

// ==================== 設定 ====================
export type AiProvider = 'claude' | 'gemini';

export interface AppSettings {
  aiProvider: AiProvider;
  claudeKey: string;
  geminiKey: string;
  maxFiles: number;         // 1クエリに使う最大ファイル数
  maxCharsPerFile: number;  // 1ファイルの最大文字数（抜粋）
}

export const DEFAULT_SETTINGS: AppSettings = {
  aiProvider: 'gemini',
  claudeKey: '',
  geminiKey: '',
  maxFiles: 8,
  maxCharsPerFile: 6000,
};
