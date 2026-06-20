import { useState } from 'react';
import { ChevronRight, ChevronDown, File, Folder } from 'lucide-react';
import type { CodeFile } from '../types';

interface TreeNode {
  name: string;
  path: string;
  children: Map<string, TreeNode>;
  file?: CodeFile;
}

function buildTree(files: CodeFile[]): TreeNode {
  const root: TreeNode = { name: '', path: '', children: new Map() };

  for (const file of files) {
    const parts = file.path.split('/');
    let node = root;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!node.children.has(part)) {
        node.children.set(part, {
          name: part,
          path: parts.slice(0, i + 1).join('/'),
          children: new Map(),
        });
      }
      node = node.children.get(part)!;
    }
    node.file = file;
  }

  return root;
}

const LANG_COLORS: Record<string, string> = {
  c: 'text-blue-400', cpp: 'text-blue-500', asm: 'text-yellow-500',
  python: 'text-green-400', javascript: 'text-yellow-400', typescript: 'text-blue-400',
  java: 'text-orange-400', rust: 'text-orange-500', go: 'text-cyan-400',
  makefile: 'text-gray-400', cmake: 'text-gray-400', bash: 'text-green-500',
  markdown: 'text-gray-400', json: 'text-gray-400', yaml: 'text-gray-400',
};

function TreeNodeView({
  node,
  onSelect,
  selectedPath,
  depth = 0,
}: {
  node: TreeNode;
  onSelect: (f: CodeFile) => void;
  selectedPath: string;
  depth?: number;
}) {
  const [open, setOpen] = useState(depth < 2);
  const isDir = node.children.size > 0;
  const isSelected = node.file?.path === selectedPath;

  if (!node.name) {
    // ルートノード：子のみ表示
    return (
      <>
        {Array.from(node.children.values()).map(child => (
          <TreeNodeView key={child.path} node={child} onSelect={onSelect} selectedPath={selectedPath} depth={depth} />
        ))}
      </>
    );
  }

  return (
    <div>
      <button
        className={`w-full flex items-center gap-1 px-2 py-0.5 rounded text-xs text-left transition-colors
          ${isSelected ? 'bg-blue-600/20 text-blue-300' : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'}`}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        onClick={() => {
          if (isDir) setOpen(!open);
          else if (node.file) onSelect(node.file);
        }}
      >
        {isDir ? (
          <>
            {open ? <ChevronDown size={12} className="shrink-0" /> : <ChevronRight size={12} className="shrink-0" />}
            <Folder size={12} className="shrink-0 text-yellow-600" />
          </>
        ) : (
          <>
            <span className="w-3 shrink-0" />
            <File size={12} className={`shrink-0 ${LANG_COLORS[node.file?.language ?? ''] ?? 'text-gray-500'}`} />
          </>
        )}
        <span className="truncate">{node.name}</span>
        {node.file && (
          <span className="ml-auto shrink-0 text-gray-600">{node.file.lineCount}L</span>
        )}
      </button>
      {isDir && open && (
        <div>
          {Array.from(node.children.values()).map(child => (
            <TreeNodeView key={child.path} node={child} onSelect={onSelect} selectedPath={selectedPath} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

interface Props {
  files: CodeFile[];
  onSelect: (f: CodeFile) => void;
  selectedPath: string;
}

export default function FileTree({ files, onSelect, selectedPath }: Props) {
  const tree = buildTree(files);

  return (
    <div className="overflow-y-auto h-full py-1">
      <TreeNodeView node={tree} onSelect={onSelect} selectedPath={selectedPath} />
    </div>
  );
}
