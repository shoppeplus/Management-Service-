import { createHmac, timingSafeEqual } from 'node:crypto'

export function verifyFacebookWebhookSignature(rawBody, signature, secret) {
  if (
    typeof secret !== 'string' ||
    !secret ||
    typeof signature !== 'string' ||
    !/^sha256=[a-f0-9]{64}$/i.test(signature)
  )
    return false
  const digest = Buffer.from(`sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`)
  const actual = Buffer.from(signature.toLowerCase())
  return actual.length === digest.length && timingSafeEqual(actual, digest)
}
