// Ver 1.0 catalog labels, including legacy SKU labels used before tenant initialization.
const branches = [
  [
    'cat-electronics',
    'DIEN_TU',
    'Điện tử',
    'Electronics',
    [
      ['sub-camera', 'Camera & An ninh', 'Cameras & Security'],
      ['sub-smartlock', 'Khóa vân tay & SmartHome', 'Smart Locks & Home'],
    ],
  ],
  [
    'cat-home',
    'DO_GIA_DUNG',
    'Đồ gia dụng',
    'Home & Living',
    [
      ['sub-lighting', 'Đèn LED & Chiếu sáng', 'LED Lighting'],
      ['sub-kitchen', 'Bình nhiệt & Gốm sứ', 'Drinkware & Ceramics'],
    ],
  ],
  [
    'cat-cosmetics',
    'MY_PHAM',
    'Mỹ phẩm',
    'Cosmetics & Beauty',
    [
      ['sub-skincare', 'Chăm sóc da (Skincare)', 'Skincare'],
      ['sub-makeup', 'Trang điểm (Makeup)', 'Makeup'],
    ],
  ],
  [
    'cat-fashion',
    'THOI_TRANG',
    'Thời trang',
    'Fashion',
    [
      ['sub-shirt', 'Áo thun Unisex', 'Unisex T-Shirts'],
      ['sub-jogger', 'Quần thể thao & Jogger', 'Joggers & Sportswear'],
    ],
  ],
  [
    'cat-accessories',
    'PHU_KIEN',
    'Phụ kiện',
    'Accessories',
    [
      ['sub-bags', 'Túi xách & Ví da', 'Bags & Wallets'],
      ['sub-watches', 'Đồng hồ & Kính mắt', 'Watches & Eyewear'],
    ],
  ],
  ['cat-food', 'THUC_PHAM', 'Thực phẩm', 'Food', []],
]

export const defaultCategories = branches.flatMap(
  ([id, code, name, englishName, children], sortOrder) => [
    { id, code, name, englishName, parentId: null, sortOrder, active: true },
    ...children.map(([childId, childName, english], index) => ({
      id: childId,
      code: childId.slice(4).toUpperCase(),
      name: childName,
      englishName: english,
      parentId: id,
      sortOrder: index,
      active: true,
    })),
  ],
)
