import { Unplug } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../../../i18n'

interface Props {
  name: string
  disabled: boolean
  onConfirm: () => void
}

export function DisconnectButton({ name, disabled, onConfirm }: Props) {
  const { t } = useI18n()
  const [confirming, setConfirming] = useState(false)
  if (!confirming)
    return (
      <button
        className="button text-rose-700! hover:bg-rose-50!"
        type="button"
        aria-label={t(`Ngắt kết nối ${name}`, `Disconnect ${name}`)}
        disabled={disabled}
        onClick={() => setConfirming(true)}
      >
        <Unplug size={15} />
        {t('Ngắt kết nối', 'Disconnect')}
      </button>
    )
  return (
    <div
      className="flex w-full flex-wrap items-center gap-2 rounded-lg bg-rose-50 p-3 text-rose-900"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          setConfirming(false)
        }
      }}
    >
      <strong className="mr-auto">{t(`Ngắt kết nối ${name}?`, `Disconnect ${name}?`)}</strong>
      <button
        type="button"
        autoFocus
        className="button button-secondary"
        onClick={() => setConfirming(false)}
      >
        {t('Hủy', 'Cancel')}
      </button>
      <button
        type="button"
        className="button button-danger"
        disabled={disabled}
        onClick={() => {
          setConfirming(false)
          onConfirm()
        }}
      >
        {t('Xác nhận ngắt', 'Confirm disconnect')}
      </button>
    </div>
  )
}
