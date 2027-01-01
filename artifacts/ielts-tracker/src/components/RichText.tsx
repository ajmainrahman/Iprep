import React, { useEffect, useRef } from 'react';
import { Bold, Italic, Underline, Heading2, List, ListOrdered, Quote, RemoveFormatting } from 'lucide-react';

// Saved rich entries start with this marker; anything else is an older plain-text entry.
const MARK = '<!--rt-->';
const ALLOWED = ['B', 'STRONG', 'I', 'EM', 'U', 'H3', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'P', 'DIV', 'BR'];

/** Keeps only simple formatting tags, with no attributes. */
function clean(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style').forEach(n => n.remove());
  Array.from(doc.body.querySelectorAll('*')).reverse().forEach(el => {
    if (!ALLOWED.includes(el.tagName)) el.replaceWith(...Array.from(el.childNodes));
    else Array.from(el.attributes).forEach(a => el.removeAttribute(a.name));
  });
  return doc.body.innerHTML;
}
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const toHtml = (v: string) => (v.startsWith(MARK) ? clean(v.slice(MARK.length)) : escape(v).replace(/\n/g, '<br>'));

/** Text only, for previews, search and word counts. */
export function plainText(v: string) {
  if (!v.startsWith(MARK)) return v;
  const spaced = clean(v.slice(MARK.length)).replace(/<(br|\/p|\/div|\/li|\/h3|\/blockquote|div|ul|ol)>/g, ' $&');
  return new DOMParser().parseFromString(spaced, 'text/html').body.textContent?.trim() ?? '';
}

const TOOLS = [
  { label: 'Bold', icon: Bold, cmd: 'bold' },
  { label: 'Italic', icon: Italic, cmd: 'italic' },
  { label: 'Underline', icon: Underline, cmd: 'underline' },
  { label: 'Heading', icon: Heading2, cmd: 'formatBlock', arg: 'h3' },
  { label: 'Bulleted list', icon: List, cmd: 'insertUnorderedList' },
  { label: 'Numbered list', icon: ListOrdered, cmd: 'insertOrderedList' },
  { label: 'Quote', icon: Quote, cmd: 'formatBlock', arg: 'blockquote' },
  { label: 'Clear formatting', icon: RemoveFormatting, cmd: 'removeFormat' },
];

export function RichText({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // Fill once; the parent remounts this for each day, so typing never moves the cursor.
  useEffect(() => { if (ref.current) ref.current.innerHTML = toHtml(value); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const emit = () => {
    const el = ref.current!;
    onChange(el.textContent?.trim() ? MARK + clean(el.innerHTML) : '');
  };
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-[#ECE6D9] bg-[#FCFAF5]">
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-1 border-b border-[#ECE6D9] bg-[#F4EFE4] p-1.5">
        {TOOLS.map(t => (
          <button key={t.label} type="button" title={t.label} aria-label={t.label}
            onMouseDown={e => e.preventDefault()}
            onClick={() => { ref.current?.focus(); document.execCommand(t.cmd, false, t.arg); emit(); }}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8C7B5E] hover:bg-[#EBE2CF]">
            <t.icon className="h-4 w-4" />
          </button>
        ))}
      </div>
      <div ref={ref} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Write about your day"
        data-placeholder={placeholder} onInput={emit}
        onPaste={e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); }}
        className="min-h-[16rem] break-words p-4 text-[15px] leading-7 text-[#2A2723] outline-none empty:before:text-[#A9A296] empty:before:content-[attr(data-placeholder)] [&_h3]:text-xl [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:border-l-4 [&_blockquote]:border-[#C4B49A] [&_blockquote]:pl-3 [&_blockquote]:italic" />
    </div>
  );
}
