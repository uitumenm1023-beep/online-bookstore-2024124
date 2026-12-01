export const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;
export const stockLabel = (stock: number) => stock === 0 ? 'Sold out' : `${stock} in stock`;
