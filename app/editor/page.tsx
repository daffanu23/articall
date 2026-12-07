import Editor from '@/components/Editor';

export const metadata = { title: 'Editor – Articall' };

export default function EditorPage() {
  return <div className="editor-root"><Editor initialStage="editor" /></div>;
}
