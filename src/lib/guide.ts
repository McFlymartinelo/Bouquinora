/** Lit GUIDE.md : titres, paragraphes, listes et gras, rien de plus. */
export type Part = { kind: 'text'; text: string } | { kind: 'steps' | 'list'; items: string[] };
export interface Chapter { title: string; parts: Part[] }

export function readGuide(source: string): Chapter[] {
  return source.replace(/\r/g, '').split(/^## /m).slice(1).map((chapter) => {
    const [title = '', ...rest] = chapter.split('\n');
    const parts = rest.join('\n').split(/\n{2,}/).map((block) => block.trim()).filter(Boolean).map((block): Part => {
      const lines = block.split('\n');
      if (/^\d+\. /.test(block)) return { kind: 'steps', items: lines.map((line) => line.replace(/^\d+\. /, '')) };
      if (block.startsWith('- ')) return { kind: 'list', items: lines.map((line) => line.slice(2)) };
      return { kind: 'text', text: lines.join(' ') };
    });
    return { title: title.trim(), parts };
  });
}
/** Morceaux de texte : un sur deux est en gras. */
export const boldParts = (text: string) => text.split('**');
