import { useState } from 'react';
import { X, Check, ExternalLink } from 'lucide-react';
import type { AppSettings, AiProvider } from '../types';
import { saveSettings } from '../utils/storage';

interface Props {
  settings: AppSettings;
  onChange: (s: AppSettings) => void;
  onClose: () => void;
}

export default function Settings({ settings, onChange, onClose }: Props) {
  const [form, setForm] = useState({ ...settings });
  const [saved, setSaved] = useState(false);

  function handleSave() {
    saveSettings(form);
    onChange(form);
    setSaved(true);
    setTimeout(() => { setSaved(false); onClose(); }, 1000);
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-lg p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-100">設定</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300">
            <X size={18} />
          </button>
        </div>

        {/* AI プロバイダー */}
        <div>
          <label className="text-xs text-gray-400 mb-2 block font-medium">AIプロバイダー</label>
          <div className="flex gap-2">
            {(['gemini', 'claude'] as AiProvider[]).map(p => (
              <button
                key={p}
                onClick={() => setForm({ ...form, aiProvider: p })}
                className={`flex-1 py-2.5 px-3 rounded-lg border text-sm font-medium transition-colors ${
                  form.aiProvider === p
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700'
                }`}
              >
                {p === 'gemini' ? '✨ Gemini (Google)' : '🤖 Claude (Anthropic)'}
              </button>
            ))}
          </div>
        </div>

        {/* Gemini APIキー */}
        {form.aiProvider === 'gemini' && (
          <div>
            <label className="text-xs text-gray-400 mb-1 block font-medium flex items-center gap-2">
              Gemini APIキー
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 underline flex items-center gap-0.5"
              >
                Google AI Studio <ExternalLink size={10} />
              </a>
            </label>
            <input
              type="password"
              className="input-field font-mono"
              placeholder="AIzaSy..."
              value={form.geminiKey}
              onChange={e => setForm({ ...form, geminiKey: e.target.value })}
            />
          </div>
        )}

        {/* Claude APIキー */}
        {form.aiProvider === 'claude' && (
          <div>
            <label className="text-xs text-gray-400 mb-1 block font-medium flex items-center gap-2">
              Anthropic APIキー
              <a
                href="https://console.anthropic.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 underline flex items-center gap-0.5"
              >
                Console <ExternalLink size={10} />
              </a>
            </label>
            <input
              type="password"
              className="input-field font-mono"
              placeholder="sk-ant-..."
              value={form.claudeKey}
              onChange={e => setForm({ ...form, claudeKey: e.target.value })}
            />
          </div>
        )}

        {/* 検索設定 */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-400 mb-1 block">1クエリあたりの最大ファイル数</label>
            <input
              type="number"
              className="input-field"
              min={1} max={20}
              value={form.maxFiles}
              onChange={e => setForm({ ...form, maxFiles: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">1ファイルの最大文字数</label>
            <input
              type="number"
              className="input-field"
              min={1000} max={50000} step={1000}
              value={form.maxCharsPerFile}
              onChange={e => setForm({ ...form, maxCharsPerFile: Number(e.target.value) })}
            />
          </div>
        </div>

        <p className="text-xs text-gray-600">
          ※ APIキーはブラウザのlocalStorageに保存されます
        </p>

        <div className="flex gap-2">
          <button
            className={`btn-primary flex-1 flex items-center justify-center gap-2 ${saved ? 'bg-emerald-600 hover:bg-emerald-600' : ''}`}
            onClick={handleSave}
          >
            <Check size={14} />
            {saved ? '保存しました' : '保存'}
          </button>
          <button className="btn-secondary" onClick={onClose}>キャンセル</button>
        </div>
      </div>
    </div>
  );
}
