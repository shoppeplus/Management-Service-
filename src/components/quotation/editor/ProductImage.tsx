import { useState } from 'react'
import { ImageOff } from 'lucide-react'
import type { QuotationCatalogProduct } from '../../../services/quotationCatalog'
import { useI18n } from '../../../i18n'

export function ProductImage({
  product,
  onUnavailable,
}: {
  product: Pick<QuotationCatalogProduct, 'id' | 'name' | 'imageUrl'>
  onUnavailable: (id: string) => void
}) {
  const [failed, setFailed] = useState(false)
  const { t } = useI18n()
  return (
    <span className="quotation-product-image">
      {product.imageUrl && !failed ? (
        <img
          src={product.imageUrl}
          alt={product.name}
          loading="lazy"
          onError={() => {
            setFailed(true)
            onUnavailable(product.id)
          }}
        />
      ) : (
        <span className="quotation-no-image">
          <ImageOff size={20} />
          <small>{t('Chưa có ảnh', 'No image')}</small>
        </span>
      )}
    </span>
  )
}
