const normalizeCategory = (category) =>
  category
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .trim()
    .toLowerCase()

const parentAliasesByChild = new Map()
const addCategoryChildren = (children, parents) => {
  const normalizedParents = parents.map(normalizeCategory)
  for (const child of children) {
    parentAliasesByChild.set(normalizeCategory(child), normalizedParents)
  }
}

addCategoryChildren(['Camera & An ninh', 'Cameras & Security'], ['Điện tử', 'Electronics'])
addCategoryChildren(['Khóa vân tay & SmartHome', 'Smart Locks & Home'], ['Điện tử', 'Electronics'])
addCategoryChildren(['Đèn LED & Chiếu sáng', 'LED Lighting'], ['Đồ gia dụng', 'Home & Living'])
addCategoryChildren(
  ['Bình nhiệt & Gốm sứ', 'Drinkware & Ceramics'],
  ['Đồ gia dụng', 'Home & Living'],
)
addCategoryChildren(['Chăm sóc da (Skincare)', 'Skincare'], ['Mỹ phẩm', 'Cosmetics & Beauty'])
addCategoryChildren(['Trang điểm (Makeup)', 'Makeup'], ['Mỹ phẩm', 'Cosmetics & Beauty'])
addCategoryChildren(['Áo thun Unisex', 'Unisex T-Shirts'], ['Thời trang', 'Fashion'])
addCategoryChildren(['Quần thể thao & Jogger', 'Joggers & Sportswear'], ['Thời trang', 'Fashion'])
addCategoryChildren(['Túi xách & Ví da', 'Bags & Wallets'], ['Phụ kiện', 'Accessories'])
addCategoryChildren(['Đồng hồ & Kính mắt', 'Watches & Eyewear'], ['Phụ kiện', 'Accessories'])

export function isProductCategoryInScope(category, allowedCategories) {
  if (typeof category !== 'string' || !category.trim()) return false
  const normalized = normalizeCategory(category)
  if (allowedCategories.has(normalized)) return true
  return (
    parentAliasesByChild.get(normalized)?.some((parent) => allowedCategories.has(parent)) ?? false
  )
}
