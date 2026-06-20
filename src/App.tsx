import { useState, useCallback } from 'react';
import {
  FolderOpen, Settings as SettingsIcon, Code2,
  Files, ChevronLeft, ChevronRight, Eye,
} from 'lucide-react';
import type { CodeFile, LoadProgress, AppSettings } from './types';
import { loadDirectory } from './utils/fileSystem';
import { loadSettings } from './utils/storage';
import FileTree from './components/FileTree';
import FileViewer from './components/FileViewer';
import ChatInterface from './components/ChatInterface';
import Settings from './components/Settings';

type Panel = 'chat' | 'file';

export default function App() {
  const [files, setFiles] = useState<CodeFile[]>([]);
  const [rootName, setRootName] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<LoadProgress | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<CodeFile | null>(null);
  const [activePanel, setActivePanel] = useState<Panel>('chat');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [showSettings, setShowSettings] = useState(false);

  const handleLoad = useCallback(async () => {
    setLoadError(null);
    try {
      setLoading(true);
      const { files: loaded, rootName: name } = await loadDirectory(p => setProgress(p));
      setFiles(loaded);
      setRootName(name);
      setProgress(null);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setLoadError(err?.message ?? 'フォルダの読み込みに失敗しました');
      }
    } finally {
      setLoading(false);
      setProgress(null);
    }
  }, []);

  function handleSelectFile(f: CodeFile) {
    setSelectedFile(f);
    setActivePanel('file');
  }

  // ==================== 未ロード画面 ====================
  if (files.length === 0 && !loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-8 p-8">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto">
            <Code2 size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-100">コード検索 AI</h1>
          <p className="text-gray-500 text-sm max-w-sm">
            ソースコードのフォルダを読み込み、AIに質問してコードを理解しましょう
          </p>
        </div>

        {loadError && (
          <div className="bg-red-950 border border-red-800 text-red-400 text-sm px-4 py-3 rounded-xl max-w-sm text-center">
            {loadError}
          </div>
        )}

        <div className="flex flex-col items-center gap-3">
          <button
            className="btn-primary flex items-center gap-2 text-base px-6 py-3"
            onClick={handleLoad}
          >
            <FolderOpen size={18} />
            フォルダを選択して読み込む
          </button>
          <p className="text-xs text-gray-700">
            ※ Chrome / Edge 推奨（File System Access API を使用）
          </p>
        </div>

        <button
          className="btn-secondary flex items-center gap-2"
          onClick={() => setShowSettings(true)}
        >
          <SettingsIcon size={14} />
          APIキー設定
        </button>

        {showSettings && (
          <Settings settings={settings} onChange={setSettings} onClose={() => setShowSettings(false)} />
        )}
      </div>
    );
  }

  // ==================== ローディング画面 ====================
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8">
        <div className="w-12 h-12 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-gray-400 text-sm">ファイルを読み込み中...</p>
        {progress && (
          <div className="text-center space-y-1">
            <p className="text-blue-400 text-sm font-mono">{progress.loaded} ファイル読み込み済み</p>
            <p className="text-gray-600 text-xs truncate max-w-xs">{progress.current}</p>
          </div>
        )}
      </div>
    );
  }

  // ==================== メイン画面 ====================
  const langStats = files.reduce<Record<string, number>>((acc, f) => {
    acc[f.language] = (acc[f.language] ?? 0) + 1;
    return acc;
  }, {});
  const topLangs = Object.entries(langStats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([lang, count]) => `${lang}(${count})`);

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* ヘッダー */}
      <header className="h-11 border-b border-gray-800 flex items-center px-4 gap-3 shrink-0 bg-gray-900">
        <div className="flex items-center gap-2 min-w-0">
          <Code2 size={16} className="text-blue-500 shrink-0" />
          <span className="text-sm font-bold text-gray-200 truncate">{rootName}</span>
          <span className="text-xs text-gray-600 shrink-0">
            {files.length}ファイル · {topLangs.join(', ')}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button
            className="btn-secondary text-xs flex items-center gap-1.5 !py-1.5"
            onClick={handleLoad}
          >
            <FolderOpen size={13} /> 別フォルダを開く
          </button>
          <button
            className="w-8 h-8 rounded-lg bg-gray-800 flex items-center justify-center text-gray-400 hover:text-gray-200 hover:bg-gray-700 transition-colors"
            onClick={() => setShowSettings(true)}
          >
            <SettingsIcon size={15} />
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* サイドバー（ファイルツリー） */}
        <aside className={`border-r border-gray-800 bg-gray-900 flex flex-col transition-all duration-200 ${sidebarOpen ? 'w-60' : 'w-0'} shrink-0 overflow-hidden`}>
          <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800">
            <span className="text-xs text-gray-500 font-medium flex items-center gap-1.5">
              <Files size={13} /> ファイル一覧
            </span>
          </div>
          <FileTree
            files={files}
            onSelect={handleSelectFile}
            selectedPath={selectedFile?.path ?? ''}
          />
        </aside>

        {/* サイドバー開閉ボタン */}
        <button
          className="w-4 border-r border-gray-800 bg-gray-900 hover:bg-gray-800 transition-colors flex items-center justify-center shrink-0"
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          {sidebarOpen
            ? <ChevronLeft size={12} className="text-gray-600" />
            : <ChevronRight size={12} className="text-gray-600" />
          }
        </button>

        {/* メインコンテンツ */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* パネル切替タブ */}
          <div className="flex border-b border-gray-800 shrink-0">
            <button
              className={`px-4 py-2 text-xs font-medium flex items-center gap-1.5 border-b-2 transition-colors ${
                activePanel === 'chat'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-gray-600 hover:text-gray-400'
              }`}
              onClick={() => setActivePanel('chat')}
            >
              <Code2 size={13} /> AIチャット
            </button>
            {selectedFile && (
              <button
                className={`px-4 py-2 text-xs font-medium flex items-center gap-1.5 border-b-2 transition-colors ${
                  activePanel === 'file'
                    ? 'border-blue-500 text-blue-400'
                    : 'border-transparent text-gray-600 hover:text-gray-400'
                }`}
                onClick={() => setActivePanel('file')}
              >
                <Eye size={13} /> {selectedFile.name}
              </button>
            )}
          </div>

          <div className="flex-1 overflow-hidden">
            {activePanel === 'chat' && (
              <ChatInterface
                files={files}
                settings={settings}
                rootName={rootName}
                onSelectFile={handleSelectFile}
              />
            )}
            {activePanel === 'file' && selectedFile && (
              <FileViewer file={selectedFile} onClose={() => setActivePanel('chat')} />
            )}
          </div>
        </main>
      </div>

      {showSettings && (
        <Settings settings={settings} onChange={setSettings} onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
}
