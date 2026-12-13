export interface CatalogProductItem {
  id: string
  sku: string
  name: string
  priceKnown?: boolean
  priceVnd: number
  stock: number
  categoryName: string
  subCategoryName: string
}

export interface ProductSubCategory {
  code?: string
  id: string
  name: string
  englishName: string
  parentName: string
  products: CatalogProductItem[]
}

export interface ProductCategoryNode {
  id: string
  name: string
  englishName: string
  code: string
  children: ProductSubCategory[]
  products: CatalogProductItem[]
}

export const PRODUCT_CATEGORY_TREE: ProductCategoryNode[] = [
  {
    id: 'cat-electronics',
    name: 'Điện tử',
    englishName: 'Electronics',
    code: 'DIEN_TU',
    children: [
      {
        id: 'sub-camera',
        name: 'Camera & An ninh',
        englishName: 'Cameras & Security',
        parentName: 'Điện tử',
        products: [
          {
            id: 'PROD-011',
            sku: 'SKU-DT-011',
            name: 'Camera An Ninh AI 4K',
            priceVnd: 4590000,
            stock: 40,
            categoryName: 'Điện tử',
            subCategoryName: 'Camera & An ninh',
          },
        ],
      },
      {
        id: 'sub-smartlock',
        name: 'Khóa vân tay & SmartHome',
        englishName: 'Smart Locks & Home',
        parentName: 'Điện tử',
        products: [
          {
            id: 'PROD-012',
            sku: 'SKU-DT-012',
            name: 'Khóa Vân Tay SmartLock Pro',
            priceVnd: 3850000,
            stock: 25,
            categoryName: 'Điện tử',
            subCategoryName: 'Khóa vân tay & SmartHome',
          },
        ],
      },
    ],
    products: [
      {
        id: 'PROD-011',
        sku: 'SKU-DT-011',
        name: 'Camera An Ninh AI 4K',
        priceVnd: 4590000,
        stock: 40,
        categoryName: 'Điện tử',
        subCategoryName: 'Camera & An ninh',
      },
      {
        id: 'PROD-012',
        sku: 'SKU-DT-012',
        name: 'Khóa Vân Tay SmartLock Pro',
        priceVnd: 3850000,
        stock: 25,
        categoryName: 'Điện tử',
        subCategoryName: 'Khóa vân tay & SmartHome',
      },
    ],
  },
  {
    id: 'cat-home',
    name: 'Đồ gia dụng',
    englishName: 'Home & Living',
    code: 'DO_GIA_DUNG',
    children: [
      {
        id: 'sub-lighting',
        name: 'Đèn LED & Chiếu sáng',
        englishName: 'LED Lighting',
        parentName: 'Đồ gia dụng',
        products: [
          {
            id: 'PROD-010',
            sku: 'SKU-GD-010',
            name: 'Đèn Bàn LED Chống Cận',
            priceVnd: 380000,
            stock: 55,
            categoryName: 'Đồ gia dụng',
            subCategoryName: 'Đèn LED & Chiếu sáng',
          },
        ],
      },
      {
        id: 'sub-kitchen',
        name: 'Bình nhiệt & Gốm sứ',
        englishName: 'Drinkware & Ceramics',
        parentName: 'Đồ gia dụng',
        products: [
          {
            id: 'PROD-009',
            sku: 'SKU-GD-009',
            name: 'Bình Giữ Nhiệt Inox 500ml',
            priceVnd: 220000,
            stock: 150,
            categoryName: 'Đồ gia dụng',
            subCategoryName: 'Bình nhiệt & Gốm sứ',
          },
        ],
      },
    ],
    products: [
      {
        id: 'PROD-009',
        sku: 'SKU-GD-009',
        name: 'Bình Giữ Nhiệt Inox 500ml',
        priceVnd: 220000,
        stock: 150,
        categoryName: 'Đồ gia dụng',
        subCategoryName: 'Bình nhiệt & Gốm sứ',
      },
      {
        id: 'PROD-010',
        sku: 'SKU-GD-010',
        name: 'Đèn Bàn LED Chống Cận',
        priceVnd: 380000,
        stock: 55,
        categoryName: 'Đồ gia dụng',
        subCategoryName: 'Đèn LED & Chiếu sáng',
      },
    ],
  },
  {
    id: 'cat-cosmetics',
    name: 'Mỹ phẩm',
    englishName: 'Cosmetics & Beauty',
    code: 'MY_PHAM',
    children: [
      {
        id: 'sub-skincare',
        name: 'Chăm sóc da (Skincare)',
        englishName: 'Skincare',
        parentName: 'Mỹ phẩm',
        products: [
          {
            id: 'PROD-002',
            sku: 'SKU-MP-002',
            name: 'Kem Chống Nắng SPF50+',
            priceVnd: 320000,
            stock: 85,
            categoryName: 'Mỹ phẩm',
            subCategoryName: 'Chăm sóc da (Skincare)',
          },
          {
            id: 'PROD-003',
            sku: 'SKU-MP-003',
            name: 'Serum Vitamin C Dưỡng Trắng',
            priceVnd: 450000,
            stock: 64,
            categoryName: 'Mỹ phẩm',
            subCategoryName: 'Chăm sóc da (Skincare)',
          },
        ],
      },
      {
        id: 'sub-makeup',
        name: 'Trang điểm (Makeup)',
        englishName: 'Makeup',
        parentName: 'Mỹ phẩm',
        products: [
          {
            id: 'PROD-001',
            sku: 'SKU-MP-001',
            name: 'Son Môi Lì Cao Cấp',
            priceVnd: 250000,
            stock: 120,
            categoryName: 'Mỹ phẩm',
            subCategoryName: 'Trang điểm (Makeup)',
          },
        ],
      },
    ],
    products: [
      {
        id: 'PROD-001',
        sku: 'SKU-MP-001',
        name: 'Son Môi Lì Cao Cấp',
        priceVnd: 250000,
        stock: 120,
        categoryName: 'Mỹ phẩm',
        subCategoryName: 'Trang điểm (Makeup)',
      },
      {
        id: 'PROD-002',
        sku: 'SKU-MP-002',
        name: 'Kem Chống Nắng SPF50+',
        priceVnd: 320000,
        stock: 85,
        categoryName: 'Mỹ phẩm',
        subCategoryName: 'Chăm sóc da (Skincare)',
      },
      {
        id: 'PROD-003',
        sku: 'SKU-MP-003',
        name: 'Serum Vitamin C Dưỡng Trắng',
        priceVnd: 450000,
        stock: 64,
        categoryName: 'Mỹ phẩm',
        subCategoryName: 'Chăm sóc da (Skincare)',
      },
    ],
  },
  {
    id: 'cat-fashion',
    name: 'Thời trang',
    englishName: 'Fashion',
    code: 'THOI_TRANG',
    children: [
      {
        id: 'sub-shirt',
        name: 'Áo thun Unisex',
        englishName: 'Unisex T-Shirts',
        parentName: 'Thời trang',
        products: [
          {
            id: 'PROD-004',
            sku: 'SKU-TT-004',
            name: 'Áo Thun Unisex Basic',
            priceVnd: 180000,
            stock: 210,
            categoryName: 'Thời trang',
            subCategoryName: 'Áo thun Unisex',
          },
        ],
      },
      {
        id: 'sub-jogger',
        name: 'Quần thể thao & Jogger',
        englishName: 'Joggers & Sportswear',
        parentName: 'Thời trang',
        products: [
          {
            id: 'PROD-005',
            sku: 'SKU-TT-005',
            name: 'Quần Jogger Thể Thao',
            priceVnd: 350000,
            stock: 95,
            categoryName: 'Thời trang',
            subCategoryName: 'Quần thể thao & Jogger',
          },
        ],
      },
    ],
    products: [
      {
        id: 'PROD-004',
        sku: 'SKU-TT-004',
        name: 'Áo Thun Unisex Basic',
        priceVnd: 180000,
        stock: 210,
        categoryName: 'Thời trang',
        subCategoryName: 'Áo thun Unisex',
      },
      {
        id: 'PROD-005',
        sku: 'SKU-TT-005',
        name: 'Quần Jogger Thể Thao',
        priceVnd: 350000,
        stock: 95,
        categoryName: 'Thời trang',
        subCategoryName: 'Quần thể thao & Jogger',
      },
    ],
  },
  {
    id: 'cat-accessories',
    name: 'Phụ kiện',
    englishName: 'Accessories',
    code: 'PHU_KIEN',
    children: [
      {
        id: 'sub-bags',
        name: 'Túi xách & Ví da',
        englishName: 'Bags & Wallets',
        parentName: 'Phụ kiện',
        products: [
          {
            id: 'PROD-006',
            sku: 'SKU-PK-006',
            name: 'Túi Xách Nữ Mini',
            priceVnd: 290000,
            stock: 42,
            categoryName: 'Phụ kiện',
            subCategoryName: 'Túi xách & Ví da',
          },
        ],
      },
      {
        id: 'sub-watches',
        name: 'Đồng hồ & Kính mắt',
        englishName: 'Watches & Eyewear',
        parentName: 'Phụ kiện',
        products: [
          {
            id: 'PROD-008',
            sku: 'SKU-PK-008',
            name: 'Đồng Hồ Dây Da Nam',
            priceVnd: 550000,
            stock: 30,
            categoryName: 'Phụ kiện',
            subCategoryName: 'Đồng hồ & Kính mắt',
          },
        ],
      },
    ],
    products: [
      {
        id: 'PROD-006',
        sku: 'SKU-PK-006',
        name: 'Túi Xách Nữ Mini',
        priceVnd: 290000,
        stock: 42,
        categoryName: 'Phụ kiện',
        subCategoryName: 'Túi xách & Ví da',
      },
      {
        id: 'PROD-008',
        sku: 'SKU-PK-008',
        name: 'Đồng Hồ Dây Da Nam',
        priceVnd: 550000,
        stock: 30,
        categoryName: 'Phụ kiện',
        subCategoryName: 'Đồng hồ & Kính mắt',
      },
    ],
  },
]
