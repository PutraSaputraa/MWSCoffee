export const categories = [
  { id: 'coffee', label: 'Kopi' },
  { id: 'non-coffee', label: 'Non-kopi' },
  { id: 'pastry', label: 'Pastry' },
]

export const productImages = [
  { id: 'kopi-susu', label: 'Kopi susu', src: '/images/kopi-susu.webp' },
  { id: 'americano', label: 'Americano', src: '/images/americano.webp' },
  { id: 'matcha', label: 'Matcha', src: '/images/matcha.webp' },
  { id: 'croissant', label: 'Croissant', src: '/images/croissant.webp' },
]

export const sampleProducts = [
  {
    id: 'kopi-susu-mws',
    name: 'Kopi Susu MWS',
    description: 'Espresso, susu segar, dan manis lembut gula aren.',
    category: 'coffee',
    price: 24000,
    image: 'kopi-susu',
    active: true,
    position: 10,
  },
  {
    id: 'iced-americano',
    name: 'Iced Americano',
    description: 'Espresso dan air dingin. Ringan, bersih, menyegarkan.',
    category: 'coffee',
    price: 22000,
    image: 'americano',
    active: true,
    position: 20,
  },
  {
    id: 'matcha-latte',
    name: 'Matcha Latte',
    description: 'Matcha yang lembut berpadu dengan susu segar.',
    category: 'non-coffee',
    price: 28000,
    image: 'matcha',
    active: true,
    position: 30,
  },
  {
    id: 'butter-croissant',
    name: 'Butter Croissant',
    description: 'Renyah di luar, berlapis lembut, dan wangi mentega.',
    category: 'pastry',
    price: 18000,
    image: 'croissant',
    active: true,
    position: 40,
  },
]

export function productPhoto(product) {
  if (product.image.startsWith('https://')) return product.image
  return productImages.find(({ id }) => id === product.image)?.src
    ?? (product.category === 'pastry' ? '/images/croissant.webp' : '/images/coffee-hero.webp')
}

export function categoryLabel(id) {
  return categories.find((category) => category.id === id)?.label ?? id
}
