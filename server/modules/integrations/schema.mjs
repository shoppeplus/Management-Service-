import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export const integrationProviderSchema = z.enum([
  'gemini',
  'telegram',
  'shopee',
  'lazada',
  'tiktok',
  'tiktokshop',
])

const tikTokShopRemoteIdSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9._-]{1,128}$/)

const hasTikTokShopControlCharacters = (value) =>
  Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return code < 32 || code === 127
  })

const tikTokShopCategorySchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine((value) => !hasTikTokShopControlCharacters(value))

const parseTikTokShopInput = (schema, input, invalidMessage, unknownFieldMessage) => {
  const result = schema.safeParse(input)
  if (!result.success) {
    const hasUnknownFields = result.error.issues.some((issue) => issue.code === 'unrecognized_keys')
    fail(400, 'INVALID_FIELDS', hasUnknownFields ? unknownFieldMessage : invalidMessage)
  }
  return result.data
}

export const tikTokShopProductIdsInputSchema = z
  .object({
    productIds: z.array(tikTokShopRemoteIdSchema).max(5000),
  })
  .strict()

export const tikTokShopCategoriesInputSchema = z
  .object({
    categories: z.array(tikTokShopCategorySchema).max(50),
  })
  .strict()

export const tikTokShopAssignmentInputSchema = z
  .object({
    userId: tikTokShopRemoteIdSchema,
  })
  .strict()

export const tikTokShopCatalogMappingsInputSchema = z
  .object({
    mappings: z
      .array(
        z
          .object({
            productId: tikTokShopRemoteIdSchema,
            externalSkuId: tikTokShopRemoteIdSchema,
            internalSkuId: tikTokShopRemoteIdSchema.nullable(),
          })
          .strict(),
      )
      .max(5000),
  })
  .strict()

export const tikTokShopOrderSyncInputSchema = z
  .object({
    warehouseId: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .refine((value) => !hasTikTokShopControlCharacters(value)),
  })
  .strict()

export const tikTokShopReplyInputSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(1)
      .max(2000)
      .refine((value) => !hasTikTokShopControlCharacters(value)),
  })
  .strict()

export function parseProviderName(provider) {
  const result = integrationProviderSchema.safeParse(provider)
  if (!result.success) {
    fail(422, 'INVALID_PROVIDER', 'Nhà cung cấp tích hợp không được hỗ trợ.')
  }
  return result.data
}

export function parseTikTokShopCatalogMappingsInput(input) {
  return parseTikTokShopInput(
    tikTokShopCatalogMappingsInputSchema,
    input,
    'Danh sách liên kết sản phẩm TikTok Shop không hợp lệ.',
    'Danh sách liên kết sản phẩm TikTok Shop có trường không được hỗ trợ.',
  )
}

export function parseTikTokShopOrderSyncInput(input) {
  return parseTikTokShopInput(
    tikTokShopOrderSyncInputSchema,
    input,
    'Cần chọn kho để nhập đơn TikTok Shop.',
    'Yêu cầu nhập đơn TikTok Shop có trường không được hỗ trợ.',
  )
}

export function parseTikTokShopReplyInput(input) {
  return parseTikTokShopInput(
    tikTokShopReplyInputSchema,
    input,
    'Nội dung tin nhắn TikTok Shop không hợp lệ.',
    'Yêu cầu gửi tin nhắn TikTok Shop có trường không được hỗ trợ.',
  )
}

export const parseTikTokShopProductIdsInput = (input) =>
  parseTikTokShopInput(
    tikTokShopProductIdsInputSchema,
    input,
    'Danh sách sản phẩm TikTok Shop không hợp lệ.',
    'Danh sách sản phẩm TikTok Shop có trường không được hỗ trợ.',
  )

export const parseTikTokShopCategoriesInput = (input) =>
  parseTikTokShopInput(
    tikTokShopCategoriesInputSchema,
    input,
    'Danh sách danh mục TikTok Shop không hợp lệ.',
    'Danh sách danh mục TikTok Shop có trường không được hỗ trợ.',
  )

export const parseTikTokShopAssignmentInput = (input) =>
  parseTikTokShopInput(
    tikTokShopAssignmentInputSchema,
    input,
    'Yêu cầu phân công TikTok Shop không hợp lệ.',
    'Yêu cầu phân công TikTok Shop có trường không được hỗ trợ.',
  )
