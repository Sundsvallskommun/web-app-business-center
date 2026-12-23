import { DocumentAttachment } from '@data-contracts/backend/data-contracts';
import { getDocumentAttachment } from '@services/document-service';
import { Button, useSnackbar } from '@sk-web-gui/react';
import { downloadBlob } from '@utils/download-blob';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const AttachmentLink = ({
  documentId,
  attachment,
  text,
}: Readonly<{
  documentId: string;
  attachment: DocumentAttachment;
  text: string;
}>) => {
  const { t } = useTranslation('decisions');
  const toastMessage = useSnackbar();
  const [isDownloading, setIsDownloading] = useState(false);

  const download = async () => {
    setIsDownloading(true);
    try {
      const base64 = await getDocumentAttachment(documentId, attachment.id);
      if (!base64) {
        toastMessage({
          position: 'bottom',
          closeable: false,
          message: t('decisions:loadDocumentError'),
          status: 'error',
        });
        return;
      }
      downloadBlob(base64, attachment.mimeType || 'application/octet-stream', attachment.name);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Button
      variant="link"
      className="whitespace-normal break-all max-w-full text-left"
      rightIcon={<Download className="ml-10" size={18} />}
      loading={isDownloading}
      disabled={isDownloading}
      onClick={download}
      aria-label={t('decisions:downloadNamed', { name: attachment.name })}
      data-cy="document-attachment-download"
    >
      {text}
    </Button>
  );
};

const fileType = (name: string): string | undefined => /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase();

// What the file is and its file type, "Tillståndsbevis (pdf)". A file that is not said to be anything is its file name.
const labelOf = (attachment: DocumentAttachment): string => {
  if (!attachment.category) return attachment.name;

  const type = fileType(attachment.name);
  return type ? `${attachment.category} (${type})` : attachment.category;
};

/**
 * The files of a document, as one of its facts. A file is named by what it is and its file type.
 * Two files that would be named the same are told apart by their file names.
 */
export default function DocumentAttachments({
  documentId,
  attachments,
}: Readonly<{
  documentId: string;
  attachments: DocumentAttachment[];
}>) {
  const { t } = useTranslation('decisions');

  if (attachments.length === 0) return null;

  const isOnlyWithItsLabel = (attachment: DocumentAttachment) =>
    attachments.filter((other) => labelOf(other) === labelOf(attachment)).length === 1;

  return (
    <div className="flex flex-col items-start gap-4" data-cy="document-attachments">
      <div className="font-bold" id="document-attachments-label">
        {t('decisions:documents')}
      </div>
      <ul className="flex flex-col items-start gap-4" aria-labelledby="document-attachments-label">
        {attachments.map((attachment) => (
          <li key={attachment.id}>
            <AttachmentLink
              documentId={documentId}
              attachment={attachment}
              text={isOnlyWithItsLabel(attachment) ? labelOf(attachment) : attachment.name}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
