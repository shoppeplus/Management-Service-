import { ArrowUpRight, FileText } from 'lucide-react'
import type { Attachment } from '../../../types/inbox'
import { formatBytes } from '../../../lib/inbox'
import { useI18n } from '../../../i18n'
import { INBOX_MSG } from '../../inboxWorkspaceClasses'

export function AttachmentPreview({ attachment: a }: { attachment: Attachment }) {
  const { t } = useI18n()
  const image = a.type.startsWith('image/') && a.url
  return (
    <div className={INBOX_MSG.attachmentCard}>
      {image && (
        <a
          href={a.url}
          target="_blank"
          rel="noreferrer"
          aria-label={t(`Xem ${a.name}`, `View ${a.name}`)}
        >
          <img className={INBOX_MSG.attachmentImage} src={a.url} alt={a.name} loading="lazy" />
        </a>
      )}
      <div className={INBOX_MSG.attachmentFile}>
        <FileText size={17} />
        <span>
          <strong>{a.name}</strong>
          <small>
            {formatBytes(a.size)}
            {!a.url ? t(' · Chỉ có thông tin tệp', ' · File metadata only') : ''}
          </small>
        </span>
        {a.url && (
          <a
            href={a.url}
            download={a.name}
            target="_blank"
            rel="noreferrer"
            aria-label={t(`Tải xuống ${a.name}`, `Download ${a.name}`)}
          >
            <ArrowUpRight size={16} />
          </a>
        )}
      </div>
    </div>
  )
}
