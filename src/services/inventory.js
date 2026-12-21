export async function getProducts(signal) {
  const response = await fetch('/api/products', {
    cache: 'no-store',
    signal
  })

  if (!response.ok) {
    throw new Error('No se pudo consultar el inventario')
  }

  return await response.json()
}

export async function checkout(items) {
  const response = await fetch('/api/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      items: items.map(item => ({
        id: item.id,
        quantity: item.quantity
      }))
    })
  })

  const data = await response.json()

  if (!response.ok || !data.success) {
    throw new Error(data.error || 'No se pudo registrar la compra')
  }

  return data
}
