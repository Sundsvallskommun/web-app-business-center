import DocumentAction from '@layouts/pages/mypages-sections/decicions-and-documents/document-action.component';

export default async function Index({ params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  return <DocumentAction path={action} />;
}
