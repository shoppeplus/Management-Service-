import { describe, expect, it } from 'vitest'
import type { Message } from '../types/inbox'
import { extractCustomerProfileCandidates } from './customerProfileExtraction'

const message = (type: Message['type'], text: string): Message => ({
  id: `${type}-${text}`,
  type,
  text,
  sentAt: '2026-11-30T08:00:00.000Z',
  delivery: 'sent',
})

describe('extractCustomerProfileCandidates', () => {
  it('extracts explicitly stated profile details only from customer messages', () => {
    const candidates = extractCustomerProfileCandidates([
      message(
        'incoming',
        'Tôi tên là Mai Anh, SĐT 090 123 4567, email mai@example.com. Công ty: Hồng Hà, địa chỉ: 12 Nguyễn Trãi, Hà Nội.',
      ),
      message('outgoing', 'Gửi tới phone 0912345678 và staff@example.com'),
      message('note', 'Khách ghi chú địa chỉ ở 88 Lê Lợi'),
    ])

    expect(candidates).toEqual({
      name: 'Mai Anh',
      phone: '090 123 4567',
      email: 'mai@example.com',
      company: 'Hồng Hà',
      location: '12 Nguyễn Trãi, Hà Nội',
    })
  })

  it('uses the latest stated value and ignores unrelated order numbers', () => {
    const candidates = extractCustomerProfileCandidates([
      message('incoming', 'Email cũ old@example.com, mã đơn 1234567890'),
      message('incoming', 'Email mới new@example.com, số điện thoại 0912345678'),
    ])

    expect(candidates).toMatchObject({
      email: 'new@example.com',
      phone: '0912345678',
    })
  })

  it('extracts an address introduced by a delivery phrase from an order message', () => {
    const candidates = extractCustomerProfileCandidates([
      message(
        'incoming',
        'Shop ơi cho mình đặt 2 Son kem lì Velvet Tint Đỏ Đất và 1 Serum Vitamin C Brightening 30ml giao về 120 Cầu Giấy Hà Nội, SĐT 0988123456 nhé!',
      ),
    ])

    expect(candidates).toEqual({
      phone: '0988123456',
      location: '120 Cầu Giấy Hà Nội',
    })
  })

  it('extracts an unlabeled address written after a phone number', () => {
    expect(
      extractCustomerProfileCandidates([
        message('incoming', '0357902068 Đồng Hòa Đông Sơn Thanh Hóa'),
      ]),
    ).toEqual({
      phone: '0357902068',
      location: 'Đồng Hòa Đông Sơn Thanh Hóa',
    })
  })

  it.each([
    ['0357902068 12 Lê Lợi, P.5, TP.HCM', '12 Lê Lợi, P.5, TP.HCM'],
    ['Đồng Hòa Đông Sơn Thanh Hóa 0357902068', 'Đồng Hòa Đông Sơn Thanh Hóa'],
    ['0357902068 12 Le Loi, phuong 5, TP Ho Chi Minh', '12 Le Loi, phuong 5, TP Ho Chi Minh'],
  ])('recognizes an unlabeled address in either phone order: %s', (text, location) => {
    expect(extractCustomerProfileCandidates([message('incoming', text)])).toMatchObject({
      phone: '0357902068',
      location,
    })
  })

  it('does not infer an unlabeled address from a customer name after a phone number', () => {
    expect(
      extractCustomerProfileCandidates([message('incoming', '0357902068 Nguyễn Văn An')]),
    ).toEqual({ phone: '0357902068' })
  })

  it('handles multiple contact fields, diacritics, punctuation, and Vietnamese phone formatting', () => {
    const candidates = extractCustomerProfileCandidates([
      message(
        'incoming',
        '🙋 Mình tên Lan Anh, sđt +84 (988) 123-456; email: lan.anh+shop@example.com; công ty mình là: Cửa hàng An Nhiên; địa chỉ giao hàng: 12 Nguyễn Trãi, P.5, TP.HCM nhé!',
      ),
    ])

    expect(candidates).toEqual({
      name: 'Lan Anh',
      phone: '+84 (988) 123-456',
      email: 'lan.anh+shop@example.com',
      company: 'Cửa hàng An Nhiên',
      location: '12 Nguyễn Trãi, P.5, TP.HCM',
    })
  })

  it.each([
    ['Giao về Quận 7 nhé!', 'Quận 7'],
    ['Ship tới 12 Lê Lợi, TP.HCM.', '12 Lê Lợi, TP.HCM'],
    ['Gửi đến 25 Nguyễn Huệ, Q.1, Hà Nội.', '25 Nguyễn Huệ, Q.1, Hà Nội'],
    ['địa chỉ nhận hàng: 8 Trần Phú, Đà Nẵng', '8 Trần Phú, Đà Nẵng'],
    ['dia chi giao hang: 120 Cau Giay, Ha Noi', '120 Cau Giay, Ha Noi'],
  ])('recognizes explicit delivery location: %s', (text, location) => {
    expect(extractCustomerProfileCandidates([message('incoming', text)])).toEqual({ location })
  })

  it.each([
    ['Công ty: Hồng Hà', 'Hồng Hà'],
    ['Cty An Nhiên', 'An Nhiên'],
    ['Công ty mình là La Maison', 'La Maison'],
    ['Công ty C.P. ABC', 'C.P. ABC'],
  ])('extracts a company name from %s', (text, company) => {
    expect(extractCustomerProfileCandidates([message('incoming', text)])).toEqual({ company })
  })

  it('does not treat an order reference as a phone number', () => {
    expect(
      extractCustomerProfileCandidates([
        message('incoming', 'Mã vận đơn 84123456789, mã sản phẩm 1234567890'),
      ]),
    ).toEqual({})
  })

  it('accepts a Vietnamese country code without a plus sign when labeled as a phone number', () => {
    expect(extractCustomerProfileCandidates([message('incoming', 'SĐT 84 988 123 456')])).toEqual({
      phone: '84 988 123 456',
    })
  })

  it('does not infer an address from a product or location mention without a delivery marker', () => {
    const candidates = extractCustomerProfileCandidates([
      message('incoming', 'Shop còn hàng ở Quận 7 không? Mình muốn đặt kem dưỡng.'),
    ])

    expect(candidates).toEqual({})
  })
})
