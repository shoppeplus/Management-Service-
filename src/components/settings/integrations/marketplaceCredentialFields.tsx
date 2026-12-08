import { type CredentialField, type MarketplaceProvider } from '../MarketplaceCredentialForm'

export const marketplaceCredentialFields: Record<MarketplaceProvider, CredentialField[]> = {
  shopee: [
    { name: 'partnerId', label: 'Shopee Partner ID' },
    { name: 'partnerKey', label: 'Shopee Partner Key', secret: true },
    { name: 'shopId', label: 'Shopee Shop ID' },
    { name: 'accessToken', label: 'Shopee access token', secret: true },
    { name: 'refreshToken', label: 'Shopee refresh token', secret: true, optional: true },
  ],
  lazada: [
    { name: 'appKey', label: 'Lazada App Key' },
    { name: 'appSecret', label: 'Lazada App Secret', secret: true },
    { name: 'accessToken', label: 'Lazada access token', secret: true },
    { name: 'refreshToken', label: 'Lazada refresh token', secret: true, optional: true },
    {
      name: 'region',
      label: 'Lazada region',
      options: [
        { value: 'vn', label: 'Vietnam' },
        { value: 'sg', label: 'Singapore' },
        { value: 'my', label: 'Malaysia' },
        { value: 'id', label: 'Indonesia' },
        { value: 'th', label: 'Thailand' },
        { value: 'ph', label: 'Philippines' },
      ],
    },
  ],
  tiktokshop: [
    { name: 'appKey', label: 'TikTok Shop App Key' },
    { name: 'appSecret', label: 'TikTok Shop App Secret', secret: true },
    { name: 'accessToken', label: 'TikTok Shop access token', secret: true },
    { name: 'shopCipher', label: 'Shop cipher', secret: true, optional: true },
  ],
}
