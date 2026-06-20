import { X, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import type { CodeFile } from '../types';

interface Props {
  file: CodeFile;
  onClose: () => void;
}

export default function FileViewer({ file, onClose }: Props) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(file.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-800 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-mono text-blue-400 truncate">{file.path}</span>
          <span className="text-xs text-gray-600 shrink-0">{file.lineCount}行</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            className="text-xs text-gray-500 hover:text-gray-300 flex items-center gap-1"
            onClick={handleCopy}
          >
            {copied ? <><Check size={12} /> コピー済み</> : <><Copy size={12} /> コピー</>}
          </button>
          <button className="text-gray-600 hover:text-gray-300" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto">
        <pre className="rounded-none border-0 text-xs leading-relaxed text-gray-300 min-h-full">
          {file.content.split('\n').map((line, i) => (
            <div key={i} className="flex">
              <span className="select-none text-gray-700 text-right pr-4 w-12 shrink-0">{i + 1}</span>
              <span className="flex-1">{line}</span>
            </div>
          ))}
        </pre>
      </div>
    </div>
  );
}
