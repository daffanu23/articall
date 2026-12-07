import Editor from '@/components/Editor';

export const metadata = { title: 'Blog & Update – Articall' };

export default function BlogPage() {
  return <div className="editor-root"><Editor initialStage="blog" /></div>;
}
