import React, { useEffect, useCallback, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Highlight from '@tiptap/extension-highlight';
import Color from '@tiptap/extension-color';
import { TextStyle } from '@tiptap/extension-text-style';
import {
  Bold,
  Highlighter,
  Heading1,
  Heading2,
  Underline as UnderlineIcon,
  Palette,
  Undo2,
  Redo2,
  AArrowUp,
  AArrowDown,
} from 'lucide-react';

const TEXT_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#ffffff', '#000000'];

const FONT_SIZES = ['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px'];

// Custom FontSize extension using TextStyle marks
const FontSize = TextStyle.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      fontSize: {
        default: null,
        parseHTML: (element: HTMLElement) => element.style.fontSize || null,
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.fontSize) return {};
          return { style: `font-size: ${attributes.fontSize}` };
        },
      },
    };
  },
});

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  content,
  onChange,
  placeholder = 'Start typing...',
  className = '',
}) => {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showFontSizePicker, setShowFontSizePicker] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2],
        },
      }),
      Underline,
      Highlight.configure({
        multicolor: false,
        HTMLAttributes: {
          class: 'bg-yellow-300/50 dark:bg-yellow-500/30 px-0.5 rounded',
        },
      }),
      TextStyle,
      Color,
      FontSize,
    ],
    content: content || '',
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: `prose prose-sm dark:prose-invert max-w-none outline-none min-h-[120px] px-4 py-3 text-sm font-medium text-main leading-relaxed ${className}`,
        'data-placeholder': placeholder,
      },
    },
  });

  // Sync content from outside
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      // Only update if content is fundamentally different (avoid cursor jumps)
      const editorContent = editor.getHTML();
      if (content !== editorContent && content !== '<p></p>') {
        editor.commands.setContent(content || '');
      }
    }
  }, [content, editor]);

  const setFontSize = useCallback(
    (size: string) => {
      if (!editor) return;
      editor.chain().focus().setMark('textStyle', { fontSize: size }).run();
      setShowFontSizePicker(false);
    },
    [editor]
  );

  const increaseFontSize = useCallback(() => {
    if (!editor) return;
    const currentAttrs = editor.getAttributes('textStyle');
    const currentSize = parseInt(currentAttrs.fontSize || '16', 10);
    const newSize = Math.min(currentSize + 2, 48);
    editor.chain().focus().setMark('textStyle', { fontSize: `${newSize}px` }).run();
  }, [editor]);

  const decreaseFontSize = useCallback(() => {
    if (!editor) return;
    const currentAttrs = editor.getAttributes('textStyle');
    const currentSize = parseInt(currentAttrs.fontSize || '16', 10);
    const newSize = Math.max(currentSize - 2, 10);
    editor.chain().focus().setMark('textStyle', { fontSize: `${newSize}px` }).run();
  }, [editor]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-color-picker]')) {
        setShowColorPicker(false);
      }
      if (!target.closest('[data-fontsize-picker]')) {
        setShowFontSizePicker(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  if (!editor) return null;

  return (
    <div className="space-y-2">
      {/* Toolbar */}
      <div className="flex items-center gap-0.5 p-1.5 bg-card border border-main rounded-xl flex-wrap">
        {/* Undo / Redo */}
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          className="p-2 hover:bg-input rounded-lg text-muted hover:text-main transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          className="p-2 hover:bg-input rounded-lg text-muted hover:text-main transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-main mx-1" />

        {/* Bold */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`p-2 rounded-lg transition-colors ${
            editor.isActive('bold')
              ? 'bg-blue-500/20 text-blue-500'
              : 'hover:bg-input text-muted hover:text-main'
          }`}
          title="Bold (Ctrl+B)"
        >
          <Bold className="w-4 h-4" />
        </button>

        {/* Underline */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={`p-2 rounded-lg transition-colors ${
            editor.isActive('underline')
              ? 'bg-blue-500/20 text-blue-500'
              : 'hover:bg-input text-muted hover:text-main'
          }`}
          title="Underline (Ctrl+U)"
        >
          <UnderlineIcon className="w-4 h-4" />
        </button>

        {/* Highlight */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHighlight().run()}
          className={`p-2 rounded-lg transition-colors ${
            editor.isActive('highlight')
              ? 'bg-yellow-500/20 text-yellow-500'
              : 'hover:bg-input text-muted hover:text-yellow-500'
          }`}
          title="Highlight"
        >
          <Highlighter className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-main mx-1" />

        {/* Heading 1 */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          className={`p-2 rounded-lg transition-colors ${
            editor.isActive('heading', { level: 1 })
              ? 'bg-blue-500/20 text-blue-500'
              : 'hover:bg-input text-muted hover:text-main'
          }`}
          title="Heading 1"
        >
          <Heading1 className="w-4 h-4" />
        </button>

        {/* Heading 2 */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={`p-2 rounded-lg transition-colors ${
            editor.isActive('heading', { level: 2 })
              ? 'bg-blue-500/20 text-blue-500'
              : 'hover:bg-input text-muted hover:text-main'
          }`}
          title="Heading 2"
        >
          <Heading2 className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-main mx-1" />

        {/* Font Size Increase / Decrease */}
        <button
          type="button"
          onClick={decreaseFontSize}
          className="p-2 hover:bg-input rounded-lg text-muted hover:text-main transition-colors"
          title="Decrease Font Size"
        >
          <AArrowDown className="w-4 h-4" />
        </button>

        <div className="relative" data-fontsize-picker>
          <button
            type="button"
            onClick={() => setShowFontSizePicker(!showFontSizePicker)}
            className="px-2 py-1 hover:bg-input rounded-lg text-muted hover:text-main transition-colors text-[11px] font-bold min-w-[40px] text-center"
            title="Font Size"
          >
            {(() => {
              const attrs = editor.getAttributes('textStyle');
              return attrs.fontSize ? attrs.fontSize.replace('px', '') : '16';
            })()}
          </button>
          {showFontSizePicker && (
            <div className="absolute left-0 top-full mt-2 p-1.5 bg-card border border-main rounded-xl shadow-xl z-50 flex flex-col gap-0.5 min-w-[60px]">
              {FONT_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setFontSize(size)}
                  className="px-3 py-1.5 hover:bg-input rounded-lg text-xs font-bold text-main transition-colors text-left"
                >
                  {size.replace('px', '')}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={increaseFontSize}
          className="p-2 hover:bg-input rounded-lg text-muted hover:text-main transition-colors"
          title="Increase Font Size"
        >
          <AArrowUp className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-main mx-1" />

        {/* Text Color */}
        <div className="relative" data-color-picker>
          <button
            type="button"
            onClick={() => setShowColorPicker(!showColorPicker)}
            className="p-2 hover:bg-input rounded-lg text-muted hover:text-main transition-colors"
            title="Text Color"
          >
            <Palette className="w-4 h-4" />
          </button>
          {showColorPicker && (
            <div className="absolute left-0 top-full mt-2 p-2 bg-card border border-main rounded-xl shadow-xl z-50 flex gap-1.5 flex-wrap max-w-[180px]">
              {TEXT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => {
                    editor.chain().focus().setColor(color).run();
                    setShowColorPicker(false);
                  }}
                  className="w-6 h-6 rounded-lg border-2 border-transparent hover:border-blue-500/50 transition-all hover:scale-110"
                  style={{ backgroundColor: color }}
                  title={color}
                />
              ))}
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().unsetColor().run();
                  setShowColorPicker(false);
                }}
                className="w-6 h-6 rounded-lg border-2 border-main hover:border-blue-500/50 transition-all hover:scale-110 flex items-center justify-center text-[8px] font-bold text-muted"
                title="Remove color"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Editor Content */}
      <div className="border border-main rounded-xl overflow-hidden bg-transparent focus-within:border-blue-500/50 transition-colors">
        <EditorContent editor={editor} />
      </div>

      <p className="text-[10px] text-muted">
        <span className="font-semibold">Ctrl+Z</span> Undo &nbsp;|&nbsp; <span className="font-semibold">Ctrl+Shift+Z</span> Redo &nbsp;|&nbsp; <span className="font-semibold">Ctrl+B</span> Bold &nbsp;|&nbsp; <span className="font-semibold">Ctrl+U</span> Underline
      </p>
    </div>
  );
};
