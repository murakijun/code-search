import type { SearchResult, AiProvider, ChatMessage } from '../types';

function buildSystemPrompt(totalFiles: number, rootName: string): string {
  return `あなたは熟練したソフトウェアエンジニアです。
ユーザーが読み込んだソースコードリポジトリ「${rootName}」（全${totalFiles}ファイル）について質問に答えます。

回答のルール:
- 提供されたコード抜粋を具体的に参照して回答する
- 関数名・変数名・ファイル名を必ず引用する
- コードの引用は \`\`\`言語名 ... \`\`\` の形式で記述する
- 不明な点は正直に「提供されたコードからは判断できません」と伝える
- 回答は日本語で行う`;
}

function buildUserPrompt(
  query: string,
  results: SearchResult[],
  history: ChatMessage[]
): string {
  const contextParts = results.map(r => {
    const excerptText = r.excerpts.map(e =>
      `// L${e.startLine}\n${e.lines.join('\n')}`
    ).join('\n\n...\n\n');

    return `### ${r.file.path} (関連度: ${r.score})\n\`\`\`${r.file.language}\n${excerptText}\n\`\`\``;
  });

  const historyText = history.slice(-6).map(m =>
    `${m.role === 'user' ? 'ユーザー' : 'AI'}: ${m.content}`
  ).join('\n');

  return [
    results.length > 0 ? `## 検索されたコード抜粋\n${contextParts.join('\n\n')}` : '（関連ファイルが見つかりませんでした）',
    history.length > 0 ? `## 会話履歴\n${historyText}` : '',
    `## 質問\n${query}`,
  ].filter(Boolean).join('\n\n');
}

/**
 * Claude API（ストリーミング）でコードを分析
 */
export async function queryWithClaude(
  query: string,
  results: SearchResult[],
  history: ChatMessage[],
  apiKey: string,
  totalFiles: number,
  rootName: string,
  onChunk: (text: string) => void
): Promise<void> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4096,
      stream: true,
      system: buildSystemPrompt(totalFiles, rootName),
      messages: [{ role: 'user', content: buildUserPrompt(query, results, history) }],
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Claude API error: ${res.status} ${JSON.stringify(err)}`);
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const lines = decoder.decode(value).split('\n');
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6);
      if (data === '[DONE]') return;
      try {
        const parsed = JSON.parse(data);
        const text = parsed.delta?.text;
        if (text) onChunk(text);
      } catch { /* skip */ }
    }
  }
}

/**
 * Gemini API（ストリーミング）でコードを分析
 */
export async function queryWithGemini(
  query: string,
  results: SearchResult[],
  history: ChatMessage[],
  apiKey: string,
  totalFiles: number,
  rootName: string,
  onChunk: (text: string) => void
): Promise<void> {
  const prompt = buildSystemPrompt(totalFiles, rootName) + '\n\n' + buildUserPrompt(query, results, history);

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?key=${apiKey}&alt=sse`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 4096 },
      }),
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Gemini API error: ${res.status} ${JSON.stringify(err)}`);
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const lines = decoder.decode(value).split('\n');
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      try {
        const parsed = JSON.parse(line.slice(6));
        const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) onChunk(text);
      } catch { /* skip */ }
    }
  }
}

/**
 * プロバイダーに応じてAPIを呼び出す統合関数
 */
export async function queryAI(
  query: string,
  results: SearchResult[],
  history: ChatMessage[],
  provider: AiProvider,
  apiKey: string,
  totalFiles: number,
  rootName: string,
  onChunk: (text: string) => void
): Promise<void> {
  if (provider === 'claude') {
    return queryWithClaude(query, results, history, apiKey, totalFiles, rootName, onChunk);
  }
  return queryWithGemini(query, results, history, apiKey, totalFiles, rootName, onChunk);
}
