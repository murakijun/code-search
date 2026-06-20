import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Bot, User, FileCode, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import type { ChatMessage, CodeFile, AppSettings, SearchResult } from '../types';
import { searchFiles } from '../utils/codeSearch';
import { queryAI } from '../utils/aiApi';
import { genId } from '../utils/storage';

// シンプルなMarkdownレンダラー（コードブロック対応）
function renderMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((part, i) => {
    if (part.startsWith('```')) {
      const lines = part.slice(3).split('\n');
      const lang = lines[0].trim();
      const code = lines.slice(1, -1).join('\n');
      return (
        <pre key={i} className="my-2 text-xs text-gray-300">
          {lang && <div className="text-gray-600 text-xs mb-1">{lang}</div>}
          <code>{code}</code>
        </pre>
      );
    }
    // インラインコードと改行を処理
    return (
      <span key={i}>
        {part.split(/(`[^`]+`)/g).map((s, j) =>
          s.startsWith('`') && s.endsWith('`')
            ? <code key={j}>{s.slice(1, -1)}</code>
            : s.split('\n').map((line, k) => (
                <span key={k}>{line}{k < s.split('\n').length - 1 && <br />}</span>
              ))
        )}
      </span>
    );
  });
}

interface MessageBubbleProps {
  msg: ChatMessage;
  files: CodeFile[];
  onSelectFile: (f: CodeFile) => void;
}

function MessageBubble({ msg, files, onSelectFile }: MessageBubbleProps) {
  const [showRefs, setShowRefs] = useState(false);
  const isUser = msg.role === 'user';
  const refFiles = files.filter(f => msg.referencedPaths?.includes(f.path));

  return (
    <div className={`flex gap-3 fade-in ${isUser ? 'flex-row-reverse' : ''}`}>
      <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5
        ${isUser ? 'bg-blue-600' : 'bg-gray-700'}`}
      >
        {isUser ? <User size={14} /> : <Bot size={14} className="text-blue-400" />}
      </div>

      <div className={`max-w-[80%] space-y-1.5 ${isUser ? 'items-end flex flex-col' : ''}`}>
        <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed
          ${isUser
            ? 'bg-blue-600 text-white rounded-tr-sm'
            : 'bg-gray-800 text-gray-200 rounded-tl-sm'}`}
        >
          {isUser ? msg.content : renderMarkdown(msg.content)}
        </div>

        {refFiles.length > 0 && (
          <div>
            <button
              className="text-xs text-gray-600 hover:text-gray-400 flex items-center gap-1"
              onClick={() => setShowRefs(!showRefs)}
            >
              <FileCode size={11} />
              参照ファイル {refFiles.length}件
              {showRefs ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>
            {showRefs && (
              <div className="flex flex-wrap gap-1 mt-1">
                {refFiles.map(f => (
                  <button
                    key={f.path}
                    className="text-xs bg-gray-800 text-blue-400 hover:text-blue-300 px-2 py-0.5 rounded font-mono"
                    onClick={() => onSelectFile(f)}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <p className="text-xs text-gray-700">{new Date(msg.timestamp).toLocaleTimeString('ja-JP')}</p>
      </div>
    </div>
  );
}

interface Props {
  files: CodeFile[];
  settings: AppSettings;
  rootName: string;
  onSelectFile: (f: CodeFile) => void;
}

export default function ChatInterface({ files, settings, rootName, onSelectFile }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamText]);

  const getApiKey = useCallback(() => {
    return settings.aiProvider === 'claude' ? settings.claudeKey : settings.geminiKey;
  }, [settings]);

  async function handleSend() {
    const q = input.trim();
    if (!q || isLoading) return;

    const apiKey = getApiKey();
    if (!apiKey) {
      setError('APIキーを設定してください（右上の設定アイコン）');
      return;
    }

    const userMsg: ChatMessage = {
      id: genId(), role: 'user', content: q, timestamp: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);
    setError(null);

    // キーワード検索で関連ファイルを抽出
    const results: SearchResult[] = searchFiles(files, q, settings.maxFiles);

    let accumulated = '';
    setStreamText('');

    try {
      await queryAI(
        q, results, messages, settings.aiProvider, apiKey,
        files.length, rootName,
        (chunk) => {
          accumulated += chunk;
          setStreamText(accumulated);
        }
      );

      const aiMsg: ChatMessage = {
        id: genId(),
        role: 'assistant',
        content: accumulated,
        referencedPaths: results.map(r => r.file.path),
        timestamp: new Date().toISOString(),
      };
      setMessages(prev => [...prev, aiMsg]);
      setStreamText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'エラーが発生しました');
      setStreamText('');
    } finally {
      setIsLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* メッセージ一覧 */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center text-gray-600 space-y-3">
            <Bot size={40} className="text-gray-700" />
            <p className="text-sm">コードについて何でも聞いてください</p>
            <div className="text-xs space-y-1">
              {[
                '「main関数はどこにありますか？」',
                '「割り込み処理の実装を教えてください」',
                '「メモリ管理はどのように行っていますか？」',
              ].map(ex => (
                <button
                  key={ex}
                  className="block w-full text-left bg-gray-800 hover:bg-gray-700 rounded-lg px-3 py-2 text-gray-400 hover:text-gray-200 transition-colors"
                  onClick={() => setInput(ex.slice(1, -1))}
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map(msg => (
          <MessageBubble key={msg.id} msg={msg} files={files} onSelectFile={onSelectFile} />
        ))}

        {/* ストリーミング中の表示 */}
        {isLoading && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-full bg-gray-700 flex items-center justify-center shrink-0 mt-0.5">
              <Bot size={14} className="text-blue-400" />
            </div>
            <div className="bg-gray-800 rounded-2xl rounded-tl-sm px-4 py-3 max-w-[80%]">
              {streamText ? (
                <div className="text-sm text-gray-200 leading-relaxed">
                  {renderMarkdown(streamText)}
                </div>
              ) : (
                <div className="flex items-center gap-1 py-1">
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </div>
              )}
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-950 border border-red-800 rounded-xl px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* 入力エリア */}
      <div className="shrink-0 border-t border-gray-800 px-4 py-3">
        {messages.length > 0 && (
          <div className="flex justify-end mb-2">
            <button
              className="text-xs text-gray-700 hover:text-gray-500 flex items-center gap-1"
              onClick={() => setMessages([])}
            >
              <Trash2 size={11} /> 会話をクリア
            </button>
          </div>
        )}
        <div className="flex gap-2 items-end">
          <textarea
            ref={textareaRef}
            className="input-field flex-1 resize-none min-h-[42px] max-h-36 leading-relaxed"
            placeholder="コードについて質問する... (Shift+Enterで改行)"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          <button
            className="btn-primary shrink-0 h-[42px] w-[42px] flex items-center justify-center !px-0"
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
          >
            <Send size={16} />
          </button>
        </div>
        <p className="text-xs text-gray-700 mt-1.5">
          {settings.aiProvider === 'gemini' ? 'Gemini' : 'Claude'} · {files.length}ファイル読み込み済み
        </p>
      </div>
    </div>
  );
}
