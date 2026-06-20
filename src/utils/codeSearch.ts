import type { CodeFile, SearchResult, CodeExcerpt } from '../types';

const CONTEXT_LINES = 15; // キーワード周囲の表示行数

/**
 * 質問からキーワードを抽出する
 * （ストップワードを除外し、意味のある単語のみ残す）
 */
function extractKeywords(query: string): string[] {
  const stopWords = new Set([
    'の', 'は', 'が', 'を', 'に', 'で', 'と', 'て', 'な', 'も', 'や', 'か',
    'this', 'the', 'a', 'an', 'is', 'are', 'was', 'be', 'to', 'of', 'in',
    'and', 'or', 'not', 'for', 'what', 'how', 'where', 'when', 'why', 'which',
    'どこ', 'なに', 'どう', 'なぜ', 'いつ', 'どれ', 'どの', 'ある', 'いる',
    'する', 'できる', 'ください', 'について', 'とは', 'ですか',
  ]);

  return query
    .split(/[\s\u3000、。？！・()「」【】\[\]{}]+/)
    .map(w => w.trim())
    .filter(w => w.length >= 2 && !stopWords.has(w));
}

/**
 * ファイルからキーワード周辺の抜粋を取得する
 */
function extractExcerpts(
  content: string,
  keywords: string[],
  maxChars: number
): CodeExcerpt[] {
  const lines = content.split('\n');
  const matchedLines = new Set<number>();

  for (let i = 0; i < lines.length; i++) {
    const lower = lines[i].toLowerCase();
    if (keywords.some(kw => lower.includes(kw.toLowerCase()))) {
      for (let j = Math.max(0, i - CONTEXT_LINES); j <= Math.min(lines.length - 1, i + CONTEXT_LINES); j++) {
        matchedLines.add(j);
      }
    }
  }

  if (matchedLines.size === 0) {
    // キーワードが見つからない場合は先頭を返す
    return [{
      startLine: 1,
      lines: lines.slice(0, 30),
    }];
  }

  // 連続した行範囲をグループ化
  const sorted = Array.from(matchedLines).sort((a, b) => a - b);
  const groups: number[][] = [];
  let current: number[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] - sorted[i - 1] <= 1) {
      current.push(sorted[i]);
    } else {
      groups.push(current);
      current = [sorted[i]];
    }
  }
  groups.push(current);

  // 文字数制限内でグループを返す
  const excerpts: CodeExcerpt[] = [];
  let totalChars = 0;

  for (const group of groups) {
    const groupLines = group.map(i => lines[i]);
    const groupText = groupLines.join('\n');
    if (totalChars + groupText.length > maxChars) break;

    excerpts.push({ startLine: group[0] + 1, lines: groupLines });
    totalChars += groupText.length;
  }

  return excerpts;
}

/**
 * ファイル群からキーワードで関連度スコアを計算して上位を返す
 */
export function searchFiles(
  files: CodeFile[],
  query: string,
  maxFiles: number
): SearchResult[] {
  const keywords = extractKeywords(query);
  if (keywords.length === 0) return [];

  const scored: SearchResult[] = [];

  for (const file of files) {
    let score = 0;
    const nameLower = file.path.toLowerCase();
    const contentLower = file.content.toLowerCase();

    for (const kw of keywords) {
      const kwLower = kw.toLowerCase();

      // ファイルパスマッチ（高ウェイト）
      if (nameLower.includes(kwLower)) score += 10;

      // 内容マッチ（出現回数）
      let pos = 0;
      let count = 0;
      while ((pos = contentLower.indexOf(kwLower, pos)) !== -1) {
        count++;
        pos += kwLower.length;
      }
      score += Math.min(count, 20); // 最大20点
    }

    if (score > 0) {
      scored.push({ file, score, excerpts: [] });
    }
  }

  // スコア降順でソート
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, maxFiles);

  // 抜粋を生成
  return top.map(r => ({
    ...r,
    excerpts: extractExcerpts(r.file.content, keywords, 6000),
  }));
}
