import { getProducts } from './inventory.js'
import { products } from '../data/products.js'

export const MODEL = 'tiocap-joel:latest'

// TIOCAP / consultas de catálogo y respuestas progresivas
const normalizar = texto => String(texto).toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!,;:]/g, ' ').replace(/\.+$/, '').replace(/\s+/g, ' ').trim()

// Admitir tanto las categorías originales de gorras como las de la tienda ampliada.
function tipoDe(p) {
  const tipo = normalizar([p.category, p.type, p.tipo].filter(Boolean).join(' '))
  if (/\b(gorras?|urbanas?|deportivas?|truckers?|snapbacks?)\b/.test(tipo)) return 'Gorras'
  if (/\b(poleras?|camisetas?|remeras?)\b/.test(tipo)) return 'Poleras'
  if (/\b(pantalon(es)?|jeans?|joggers?|cargos?)\b/.test(tipo)) return 'Pantalones'
  if (/\b(sudaderas?|hoodies?|buzos?)\b/.test(tipo)) return 'Sudaderas'
  return p.category
}

// TIOCAP / conjuntos con precios del catálogo
// Usamos centavos para que los límites y la suma de precios sean exactos.
function presupuestoDe(texto) {
  const plano = String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const numeros = [...plano.matchAll(/\d+(?:[.,]\d+)*/g)]
  const pista = /\b(?:tengo|dispongo de|presupuesto(?: de| es(?: de)?)?|hasta|maximo(?: de)?|tope(?: de)?|con|por|menos de|no mas de|puedo gastar|gastar|conjunto de)\s*[:=]?\s*(?:bs\.?\s*)?$/
  const importes = numeros.filter(n => {
    const antes = plano.slice(0, n.index)
    const despues = plano.slice(n.index + n[0].length)
    if (/^\s*(?:piezas?|prendas?|productos?|articulos?|gorras?|poleras?|pantalones|sudaderas?)\b/.test(despues)) return false
    return pista.test(antes) || /\b(?:bs\.?|bob)\s*$/.test(antes) ||
      /^\s*(?:bs|bob|bolivianos)\b/.test(despues)
  })
  if (numeros.length === 1 && !importes.length && /^\s*\d{2,}/.test(plano)) importes.push(numeros[0])
  if (!importes.length) return null
  if (importes.length !== 1 || /\bentre\s+(?:bs\.?\s*)?\d/.test(plano) ||
    /\d\s*(?:bs\.?\s*)?(?:a|o|y|-)\s*(?:bs\.?\s*)?\d/.test(plano)) return NaN
  const bruto = importes[0][0]
  let valor = bruto
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(bruto)) valor = bruto.replace(/\./g, '')
  else if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(bruto)) valor = bruto.replace(/,/g, '')
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(valor)) return NaN
  const centavos = Math.round(Number(valor.replace(',', '.')) * 100)
  if (!Number.isSafeInteger(centavos)) return NaN
  return /\bmenos de\b/.test(plano) ? centavos - 1 : centavos
}

function sugerirCompra(question, q, tipos, colores, porNombre, consejo, faltante, products, historial = []) {
  const conjunto = /\b(conjuntos?|outfits?|looks?|combos?|combinacion(?:es)?|atuendos?)\b/.test(q)
  const alternativa = /\b(otr[oa]s?|diferente|distint[oa]s?|alternativa)\b/.test(q)
  let limite = presupuestoDe(question)

  if (alternativa && limite === null) {
    for (const m of [...historial].reverse()) {
      if (m.role !== 'user') continue
      const anterior = presupuestoDe(m.text)
      if (anterior !== null && Number.isFinite(anterior)) {
        limite = anterior
        break
      }
    }
  }

  const anteriores = alternativa
    ? historial.filter(m => m.role === 'assistant' && !m.error)
    : []
  const presupuesto = limite !== null
  const solicita = consejo || /\b(armame|arma|dame|sugerencia\w*|compr\w*|puedo llevar\w*)\b/.test(q)
  if (!conjunto && !(presupuesto && solicita)) return null
  if (Number.isNaN(limite) || (conjunto && !presupuesto && /\d/.test(q))) {
    return '¿Cuál es tu presupuesto máximo en bolivianos? Podés escribir «hasta Bs 300».'
  }

  const [polera, pantalon, gorra, sudadera] = ['Poleras', 'Pantalones', 'Gorras', 'Sudaderas']
  const singular = { Poleras: 'Polera', Pantalones: 'Pantalón', Gorras: 'Gorra', Sudaderas: 'Sudadera' }
  const precio = p => Math.round(Number(p.price) * 100)
  const bs = n => 'Bs ' + (n % 100 ? (n / 100).toFixed(2).replace('.', ',') : n / 100)
  const requeridos = [...new Set([...tipos, ...porNombre.map(tipoDe)])]
  const varias = conjunto || requeridos.length > 1 || !requeridos.length
  const pares = [[polera, pantalon], [sudadera, pantalon], [polera, gorra], [sudadera, gorra], [pantalon, gorra]]
  let grupos = varias ? pares.filter(par => requeridos.every(t => par.includes(t))) : [requeridos]
  if (requeridos.length >= 2) grupos = [requeridos]
  if (!conjunto && !requeridos.length) grupos.push([polera], [gorra], [pantalon], [sudadera])

  const tiposTexto = {
    Poleras: 'poleras?|camisetas?|remeras?',
    Pantalones: 'pantalon(?:es)?|cargos?|joggers?|jeans?',
    Gorras: 'gorras?|truckers?|snapbacks?',
    Sudaderas: 'sudaderas?|hoodies?|buzos?'
  }
  const excluir = new Set()
  for (const [tipo, palabras] of Object.entries(tiposTexto)) {
    if (new RegExp('\\b(?:sin|excepto|no quiero) (?:una? )?(?:' + palabras + ')\\b').test(q)) excluir.add(tipo)
  }
  if (excluir.size) {
    const resto = requeridos.filter(t => !excluir.has(t))
    grupos = pares.filter(par => resto.every(t => par.includes(t)) && par.every(t => !excluir.has(t)))
  }
  if (faltante) return 'No encontré ese color en el catálogo. ¿Querés probar con otro?'
  if (/\b(sin|excepto|evitar|no quiero) (?:el |la |color )?(?:negr|blanc|roj|verd|beig|gris|azul)/.test(q)) {
    return '¿Qué color preferís para el conjunto?'
  }
  const colorDe = p => normalizar(p.color).replace(/a$/, 'o')
  const coloresFijos = {}
  for (const [tipo, palabras] of Object.entries(tiposTexto)) {
    const m = q.match(new RegExp('\\b(?:' + palabras + ') (?:de color |color )?(negr[ao]|blanc[ao]|roj[ao]|verde|beige|gris|azul)\\b'))
    if (m) coloresFijos[tipo] = m[1].replace(/a$/, 'o')
  }
  const subtipos = [[pantalon, /\bcargos?\b/, 'cargo'], [pantalon, /\bjoggers?\b/, 'jogger'],
    [pantalon, /\bjeans?\b/, 'jean'], [gorra, /\btruckers?\b/, 'trucker'],
    [gorra, /\bsnapbacks?\b/, 'snapback'], [polera, /\boversize\b/, 'oversize']]
  const opciones = products.filter(p => {
    const tipo = tipoDe(p)
    if (!(p.stock > 0 && Number.isSafeInteger(precio(p)) && precio(p) > 0)) return false
    if (coloresFijos[tipo] && colorDe(p) !== coloresFijos[tipo]) return false
    const nombre = normalizar(p.name + ' ' + (p.image || ''))
    return subtipos.every(([t, patron, palabra]) => t !== tipo || !patron.test(q) ||
      nombre.includes(palabra) || (palabra === 'jean' && nombre.includes('denim')))
  })
  let elegido = null
  let minimo = Infinity
  for (const grupo of grupos) {
    let combinaciones = [[]]
    for (const tipo of grupo) {
      const disponibles = opciones.filter(p => tipoDe(p) === tipo)
      combinaciones = combinaciones.flatMap(pre => disponibles.map(p => [...pre, p]))
    }
    for (const prendas of combinaciones) {
      if (!porNombre.every(p => prendas.includes(p))) continue
      if (!colores.every(c => prendas.some(p => colorDe(p) === normalizar(c)))) continue
      if (colores.length === 1 && !Object.keys(coloresFijos).length &&
        !prendas.every(p => colorDe(p) === normalizar(colores[0]))) continue
      const total = prendas.reduce((suma, p) => suma + precio(p), 0)
      if (anteriores.some(m =>
        prendas.every(p => normalizar(m.text).includes(normalizar(p.name)))
      )) continue
      minimo = Math.min(minimo, total)
      if (presupuesto && total > limite) continue
      // Con límite respetamos el orden de la tienda. Sin él preferimos la opción económica.
      if (!elegido || ((!presupuesto || /\b(barat\w*|economic\w*|ahorr\w*)\b/.test(q)) && total < elegido.total)) {
        elegido = { prendas, total }
      }
    }
    if (elegido) break
  }
  if (!elegido) {
    if (minimo < Infinity) {
      return 'Con ese presupuesto no alcanza para esa selección. La opción más económica cuesta ' + bs(minimo) + '.'
    }
    return 'No encontré una opción disponible con esas características. ¿Probamos otro color o tipo de prenda?'
  }

  const { prendas, total } = elegido
  const tonos = [...new Set(prendas.map(colorDe).filter(Boolean))]
  const inicio = prendas.length === 1 ? 'Te recomiendo esta prenda.' :
    tonos.length === 2 ? 'Te recomiendo combinar ' + tonos.join(' y ') + '.' : 'Te recomiendo este conjunto.'
  const lineas = prendas.map(p => '• ' + singular[tipoDe(p)] + ' ' + p.name + ' — ' + bs(precio(p)))
  const saldo = presupuesto && limite > total && !/\bmenos de\b/.test(q)
    ? '\nTe quedan ' + bs(limite - total) + ' de tu presupuesto.' : ''
  return inicio + '\n\n' + lineas.join('\n') + '\n\nTotal ' + bs(total) + '.' + saldo
}


// TIOCAP / reconocimiento de errores de escritura
// El texto visible del cliente se conserva. Las variantes de género y número
// de una misma prenda o color cuentan como una sola opción.
const vocabularioTienda = [
  'conjunto conjuntos', 'outfit outfits', 'combo combos', 'look looks', 'atuendo atuendos',
  'gorra gorras', 'polera poleras', 'camiseta camisetas', 'remera remeras',
  'pantalon pantalones', 'sudadera sudaderas', 'buzo buzos', 'hoodie hoodies',
  'trucker truckers', 'snapback snapbacks', 'cargo cargos', 'jean jeans', 'jogger joggers',
  'negro negra negros negras', 'blanco blanca blancos blancas', 'rojo roja rojos rojas',
  'verde verdes', 'beige beiges', 'azul azules', 'gris grises',
  'presupuesto presupuestos', 'precio precios', 'disponible disponibles disponibilidad',
  'recomienda recomiende recomendas recomiendas recomiendes recomendame recomiendame recomendar recomendacion recomendaciones',
  'cuanto cuanta cuantos cuantas', 'cuesta cuestan', 'tienes tienen tenes tiene',
  'sugiere sugieres sugeris sugerencia', 'combinar combina combinan combinacion combinaciones'
]
const respetarTienda = new Set((
  'hola buenas buenos gracias algun alguna algunos algunas alguien algo otra otro otros otras ' +
  'como donde cuando cuales quiero queria quisiera busco busca dame dime tengo llevo para pero ' +
  'porque ropa gorro gorros prenda prendas marca marcas bolsa bolsas talla tallas tela telas ' +
  'vale valen caro cara caros caras pago pagos pagar plata grisaceo rosa rosas rosado rosada ' +
  'amarillo amarilla marron cafe celeste violeta morada morado color colores moda estilo ayuda ' +
  'favor solo todo nada mejor bien esta este estas esto esos esas cual cualidad calidad menos ' +
  'desde mas hasta gastar numero entre excepto bajo costo costos puedes puedo quedan queda venta ' +
  'ventas viendo suelen muestra ver hacer claro oscuro corto corta largo larga mango barra logo ' +
  'ahora tienda tiendas compra compras casa calle corte cargar gorila lana blusa camisa faldas ' +
  'falta sobra colegio sport nuevo nueva parte salir playa azulada lleva calor frio juntos junto ' +
  'junta reloj zapato zapatos zapatillas mochila vestido chaqueta falda medias cartera envio ' +
  'envios oferta ofertas combinarlo casual deportiva deportivo usar vestir fiesta universidad ' +
  'encuentra cerca puesto puesta primero chico chica hombre mujer grande stock tiempo formas ' +
  'puede buen buena mano lino gente perro lugar cuento vuelta cuenta bolsos mayores vienen caso ' +
  'salgo juega jugar apoyar tienes hoja adulto pasa bolso cosas botas clase tejas clima libros ' +
  'todos camisas paño leche perros genio vendedor demasiado opcion opciones idea ideas chat ' +
  'costura descuento sudor superior pantaloncito probar remate combino combinas combine combines ' +
  'combinen combinarla combinarlos combinando combinado recomiendo recomendo recomendado sugerir ' +
  'vendes cueste cuesten'
).split(/\s+/).map(normalizar))

// Distancia de edición con intercambio de dos letras vecinas.
function distanciaTienda(a, b) {
  let anterior, fila = Array.from({length: b.length + 1}, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i]
    for (let j = 1; j <= b.length; j++) {
      nueva[j] = Math.min(fila[j] + 1, nueva[j-1] + 1, fila[j-1] + Number(a[i-1] !== b[j-1]))
      if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) {
        nueva[j] = Math.min(nueva[j], anterior[j-2] + 1)
      }
    }
    anterior = fila
    fila = nueva
  }
  return fila[b.length]
}

function leerPedidoTienda(texto) {
  const palabras = new Map()
  for (const grupo of vocabularioTienda) {
    for (const forma of grupo.split(' ')) palabras.set(forma, grupo)
  }
  for (const producto of products) {
    const datos = [producto.name, producto.category, producto.color].filter(Boolean).join(' ')
    for (const palabra of normalizar(datos).match(/[a-z]{4,24}/g) || []) {
      if (!palabras.has(palabra)) palabras.set(palabra, palabra)
    }
  }
  const variantes = {
    cojnto: 'conjunto', cojntos: 'conjuntos', gorrita: 'gorra', gorritas: 'gorras',
    overzize: 'oversize', overzise: 'oversize', buso: 'buzo', busos: 'buzos',
    hudie: 'hoodie', hudies: 'hoodies', hudi: 'hoodie', hudis: 'hoodies'
  }
  const traducir = {black: 'negro', white: 'blanco', red: 'rojo', gray: 'gris', green: 'verde', blue: 'azul'}
  let ambigua = null
  let corregido = texto.replace(/[\p{L}\p{M}\p{N}]+/gu, (original, indice) => {
    const p = normalizar(original)
    if (p.length < 4 || p.length > 24 || !/^[a-z]+$/.test(p) || palabras.has(p)) return original
    if (Object.prototype.hasOwnProperty.call(variantes, p)) return variantes[p]
    if (respetarTienda.has(p)) return original
    let mejor = Infinity
    const opciones = new Map()
    for (const [forma, grupo] of palabras) {
      const maximo = Math.max(p.length, forma.length) >= 8 && Math.min(p.length, forma.length) >= 6 ? 2 : 1
      if (Math.abs(p.length - forma.length) > Math.min(mejor, maximo)) continue
      const d = distanciaTienda(p, forma)
      if (d > maximo || d > mejor) continue
      if (d < mejor) opciones.clear()
      mejor = d
      if (!opciones.has(grupo)) opciones.set(grupo, forma)
    }
    if (opciones.size === 1) return opciones.values().next().value
    if (opciones.size > 1 && !ambigua) {
      const opcionesTexto = [...new Set([...opciones.values()].map(x => traducir[x] || x))]
      if (opcionesTexto.length === 1) return opcionesTexto[0]
      ambigua = { opciones: opcionesTexto, inicio: indice, fin: indice + original.length }
    }
    return original
  })
  // Conservar el nombre completo de un modelo, por ejemplo, NY Classic Black.
  const literal = ' ' + normalizar(corregido) + ' '
  if (/\b(?:gorras?|poleras?|pantalon(?:es)?|sudaderas?|hoodies?|conjuntos?|camisetas?)\b/.test(literal) &&
      !products.some(p => literal.includes(' ' + normalizar(p.name) + ' '))) {
    corregido = corregido.replace(/\b(black|white|red|gray|green|blue)\b/gi, x => traducir[x.toLowerCase()])
  }
  const q = normalizar(corregido)
  if (ambigua) {
    const rotulos = ambigua.opciones.map(op => '«' + op + '»')
    return { ambigua, ayuda: '¿Quisiste decir ' + rotulos.slice(0,-1).join(', ') +
      ' o ' + rotulos.at(-1) + '? Escribí la opción que preferís.' }
  }
  if (/\b(?:bs|tengo|hasta|presupuesto(?: de)?|bolivianos)\b/.test(q) &&
      /\b(?=[\doil]*\d)(?=[\doil]*[oil])[\doil]+\b/.test(q)) {
    return { ayuda: '¿Cuánto querés gastar? Escribí el monto con números, por ejemplo «300 Bs».' }
  }
  const pedido = q.match(/\b(?:algun[ao]?|un[ao]?) ([a-z]+) (?:que )?(?:me )?(?:recom\w+|sugi\w+)\b/) ||
    q.match(/^(?:que|cuales) ([a-z]{4,}) (?:tienes|tienen|tenes|hay|venden)$/)
  if (pedido && !palabras.has(pedido[1]) && !/^(?:prendas?|ropa|estilos?|opcion|opciones|productos?|ideas?|articulos?|colores|tallas|ofertas|descuentos|modelos|formas|marcas)$/.test(pedido[1])) {
    return { ayuda: '¿Buscás una gorra, una polera, un pantalón, una sudadera o un conjunto?' }
  }
  return { texto: corregido }
}

// Solo se recupera la pregunta inmediatamente anterior cuando el cliente
// responde a una aclaración. Al limpiar el chat se pierde ese contexto.
function entenderTienda(texto, historial) {
  const previa = historial?.at(-2)
  const aclaracion = historial?.at(-1)
  if (previa?.role === 'user' && aclaracion?.role === 'assistant' &&
      aclaracion.text?.startsWith('¿Quisiste decir ') && typeof previa.text === 'string') {
    const { ambigua } = leerPedidoTienda(previa.text)
    const respuesta = normalizar(texto).replace(/^(?:en |el |la |los |las |color )/, '')
    const tono = p => p.replace(/^(negr|blanc|roj)[oa]s?$/, '$1o')
    if (ambigua && ambigua.opciones.some(op => tono(op) === tono(respuesta))) {
      texto = previa.text.slice(0, ambigua.inicio) + respuesta + previa.text.slice(ambigua.fin)
    }
  }
  return leerPedidoTienda(texto)
}


function seleccionar(question, products, historial = []) {
  const q = normalizar(question)
  if (/^(hola|buenas|buen(os)? dias|buenas (tardes|noches)|hola buenas|hola tiocap( ai)?)$/.test(q)) {
    return { directa: '¡Hola! Soy TIOCAP AI. ¿Qué prenda buscás y cuánto querés gastar?' }
  }
  if (/^(muchas )?gracias( por (todo|la ayuda))?$/.test(q)) {
    return { directa: '¡De nada! Si querés, te ayudo a combinar las prendas.' }
  }
  const tipos = [
    ['Gorras', /\b(gorras?|snapbacks?|truckers?)\b/],
    ['Poleras', /\b(poleras?|camisetas?|remeras?)\b/],
    ['Pantalones', /\b(pantalon(es)?|jeans?|joggers?|cargos?)\b/],
    ['Sudaderas', /\b(sudaderas?|hoodies?|buzos?)\b/]
  ].filter(([,r]) => r.test(q)).map(([c]) => c)
  const colores = [
    ['Negro', /\bnegr[oa]s?\b/], ['Blanco', /\bblanc[oa]s?\b/],
    ['Rojo', /\broj[oa]s?\b/], ['Verde', /\bverdes?\b/],
    ['Beige', /\b(beiges?|beis)\b/], ['Azul', /\bazul(es)?\b/],
    ['Gris', /\bgris(es)?\b/]
  ].filter(([,r]) => r.test(q)).map(([c]) => c)
  const porNombre = products.filter(p => (' '+q+' ').includes(' '+normalizar(p.name)+' '))
  const frase = porNombre.reduce((texto, p) => texto.replace(normalizar(p.name), ''), q)
  const conjunto = /\b(conjuntos?|combina\w*|outfits?|looks?|acompan\w*)\b/.test(q)
  const consejo = conjunto || /\b(recom\w*|suger\w*|sugier\w*|prefer\w*|aconse\w*|estilo\w*|eleg\w*|conviene|mejor\w*|comprar\w*|vestir\w*|compar\w*)\b/.test(q)
  const complejo = /\b(salvo|excepto|sin|menos|entre|mayor|menor|mas de|mas car\w*|mas barat\w*|mas economic\w*|no|ni|otr\w*|distint\w*|diferente|evita\w*|tallas?|descuento\w*|ofertas?|envios?|por que|cuanto pag\w*|con que|para usar con|material\w*|algodon|deportiv\w*|urban\w*|reserv\w*)\b/.test(frase)
  const faltante = /\b(amarill[oa]s?|rosad[oa]s?|rosas?|morad[oa]s?|violetas?|marron(es)?|naranjas?|celestes?|cafes?|lilas?|fucsias?)\b/.test(q)
  const pideLista = /\b(cuesta\w*|cuanto\w*|precio\w*|valen?|tien\w*|tene\w*|hay|disponib\w*|quedan?|stock|muestr\w*|mostra\w*|list\w*|venden?|cuales)\b/.test(q)
  const sugerencia = sugerirCompra(question, q, tipos, colores, porNombre, consejo, faltante, products, historial)
  if (sugerencia) return { directa: sugerencia }
  const acotado = tipos.length || colores.length || porNombre.length
  const simple = !complejo && !conjunto && !faltante
  const tieneNumero = /\d/.test(q)
  let lista = products
  if (simple) {
    if (porNombre.length && tipos.length <= 1) lista = porNombre
    else if (tipos.length) lista = lista.filter(p => tipos.includes(tipoDe(p)))
    if (colores.length) lista = lista.filter(p => colores.some(c => normalizar(c) === normalizar(p.color)))
  }
  if (!simple && tipos.length > 1 && conjunto && !complejo) {
    lista = products.filter(p => tipos.includes(tipoDe(p)))
  }
  const limite = q.match(/\b(?:hasta|presupuesto de|tengo|maximo de|con)\s+(?:bs\.?\s*(\d+)\b|(\d+)\s*(?:bs|bolivianos)\b)/)
  const presupuesto = limite && !porNombre.length && !/\d[.,]\d/.test(question) && q.match(/\d+/g).length === 1
  if (simple && presupuesto) {
    lista = lista.filter(p => p.price <= Number(limite[1] || limite[2]))
  }
  const exacta = simple && acotado && !consejo && (!tieneNumero || presupuesto) &&
    (pideLista || q.split(' ').length <= 3) &&
    !/\b(truckers?|snapbacks?|joggers?|cargos?|jeans?|baggy|oversize)\b/.test(frase)
  if (!lista.length) return { directa: 'No encontré productos que coincidan con tu consulta en el catálogo.' }
  if (exacta) {
    const disponibles = lista.filter(p => p.stock > 0)
    const lineas = disponibles.map(p =>
      `• ${p.name} — Bs ${p.price} | Stock: ${p.stock} ${p.stock === 1 ? 'unidad' : 'unidades'}`)
    return { fichas: disponibles.length ? disponibles : lista, directa: lineas.length ? 'Estas son las opciones de nuestro catálogo:\n\n' + lineas.join('\n')
      : 'Esos productos están agotados.' }
  }
  // Mientras se genera el consejo, mostrar un dato real del filtro aplicado.
  const precios = lista.filter(p => p.stock > 0).map(p => Number(p.price))
  if (simple && consejo && lista.length < products.length && precios.length &&
    precios.every(Number.isFinite) && !/\b(truckers?|snapbacks?|joggers?|cargos?|jeans?|baggy|oversize)\b/.test(frase)) {
    const n = precios.length
    const desde = Math.min(...precios)
    const coincidencias = n === 1 ? '1 opción' : n + ' opciones'
    const precio = desde === Math.max(...precios) ? 'Bs ' + desde : 'desde Bs ' + desde
    return { lista, avance: coincidencias + ' en el catálogo · ' + precio + '\nConsultando a Ollama…' }
  }
  return { lista }
}

function comprobarFicha(pregunta, historial, inventario) {
  const q = normalizar(pregunta)
  if (!/\b(cuestan?|cuanto\w*|precio\w*|valen?|stock|disponib\w*|quedan?|hay|tenes|tienen)\b/.test(q)
    || /\b(conjunto\w*|ofertas?|descuentos?|presupuesto|recom\w*|combin\w*|envios?|entre|excepto|sin|menos|mas|otra?s?|distint\w*|no)\b/.test(q)) return null

  const mencionados = texto => inventario.filter(p => normalizar(texto).includes(normalizar(p.name)))
  let elegidos = mencionados(q)
  if (!elegidos.length && /\b(es[ao]s?|estas?|estos?|mism[oa]s?|de ell[ao]s?)\b/.test(q)) {
    const anterior = historial.filter(m => m.role === 'assistant' && !m.error).at(-1)
    const previos = mencionados(anterior?.text || '')
    if (previos.length === 1) elegidos = previos
  }
  if (!elegidos.length) elegidos = seleccionar(pregunta, inventario).fichas || []
  if (!elegidos.length || elegidos.length > 6) return null
  const palabras = { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 }
  const pedido = q.match(/\b(?:cuestan|valen|por|para|llevo|compro|quiero|precio de) (\d{1,3}|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/)
  const unidades = pedido ? (palabras[pedido[1]] || Number(pedido[1])) : 1
  const lineas = elegidos.map(p => p.name + ' · Bs ' + p.price + ' por unidad · ' +
    (p.stock === 0 ? 'agotado' : p.stock + (p.stock === 1 ? ' unidad disponible' : ' unidades disponibles')))
  if (unidades > 1 && elegidos.length === 1) {
    const p = elegidos[0]
    lineas.push(unidades <= p.stock ? unidades + ' unidades por Bs ' + (unidades * p.price) + '.' :
      'No alcanza el stock para llevar ' + unidades + ' unidades.')
  }
  const ficha = lineas.join('\n')
  return {
    ficha,
    revisar(texto) {
      // Mantener la respuesta de Ollama si reproduce los datos sin cambiar
      // nombre, importes ni moneda. Ante una discrepancia se muestra la ficha.
      const resto = lineas.reduce((s, linea) => s.replace(linea, ''), texto)
      if (lineas.every(l => texto.includes(l)) &&
        !/[0-9$€£]|\b(?:usd|d[oó]lar\w*|euros?|bs|bob|bolivianos?)\b/i.test(resto)) return texto
      return 'Datos del catálogo\n' + ficha
    }
  }
}

function formatCatalog(items) {
  return items.map(p => `${p.name}|${p.category}|${p.color}|${p.price}|${p.stock}`).join('\n')
}

// Un bloque TCP puede contener varias líneas NDJSON o una fracción de una línea.
async function leerEnVivo(response, onText, signal, inicio) {
  const lector = response.body.getReader()
  const decoder = new TextDecoder()
  let pendiente = '', texto = '', fin = false, primerTexto = null
  function procesar(linea) {
    if (!linea.trim() || fin) return
    let parte
    try { parte = JSON.parse(linea) }
    catch { throw new Error('Se recibió una respuesta incompleta de Ollama. Volvé a intentar.') }
    if (parte.error) throw new Error(String(parte.error))
    const fragmento = parte.message?.content
    if (typeof fragmento === 'string' && fragmento) {
      texto += fragmento
      if (primerTexto === null && texto.trim()) primerTexto = performance.now() - inicio
      if (!signal?.aborted) onText(cleanAssistantText(texto))
    }
    if (parte.done) {
      fin = true
      if (parte.done_reason === 'length' && texto.trim()) texto = texto.trimEnd() + '…'
      console.info('[TIOCAP] Ollama', {
        primerTextoMs: primerTexto === null ? null : Math.round(primerTexto),
        totalMs: Math.round(performance.now() - inicio),
        entrada: parte.prompt_eval_count, salida: parte.eval_count
      })
    }
  }
  try {
    while (!fin) {
      if (signal?.aborted) throw new DOMException('Consulta cancelada', 'AbortError')
      const {done, value} = await lector.read()
      pendiente += done ? decoder.decode() : decoder.decode(value, {stream:true})
      const lineas = pendiente.split('\n')
      pendiente = lineas.pop()
      for (const linea of lineas) procesar(linea)
      if (done) { procesar(pendiente); break }
    }
    if (!fin) throw new Error('Se interrumpió la respuesta de Ollama. Volvé a intentar.')
    return { message: { content: texto } }
  } finally {
    if (!fin) await lector.cancel().catch(() => {})
    lector.releaseLock()
  }
}


export function formatPriceText(text) {
  return text
    .replace(/(\d+(?:[.,]\d+)?)\s*(?:bs\.?|bob|bolivianos)\b/gi, 'Bs $1')
    .replace(/\bBs\.\s*/g, 'Bs ')
}

export function cleanAssistantText(text) {
  return formatPriceText(
    text
      .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[a-z]*\n?/gi, '').replace(/```/g, ''))
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1')
      .replace(/_([^_\n]+)_/g, '$1')
      .replace(/^\s*[-*+]\s+/gm, '• ')
      .replace(/^\s*\d+\.\s+/gm, (m) => m.trim() + ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  )
}

export async function askAI(question, signal, onText, historial = []) {
  const inicio = performance.now()
  if (signal?.aborted) throw new DOMException('Consulta cancelada', 'AbortError')
  const q = normalizar(question)

  // Consultas generales instantaneas.
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches)$/.test(q)) {
    return '¡Hola! Bienvenido a TIOCAP. ¿Qué estilo estás buscando?'
  }

  if (/^(hola )?(que vendes|que venden|que ropa vendes|que productos tienes|que productos venden|que vendes aqui)$/.test(q)) {
    return 'En TIOCAP tenemos gorras, poleras, pantalones y sudaderas. Puedo ayudarte a elegir prendas o armar un conjunto según tu presupuesto.'
  }

  const stream = typeof onText === 'function'

  const inventarioActual = await getProducts(signal)
  const entendido = entenderTienda(question, historial)
  if (entendido.ayuda) return entendido.ayuda

  question = entendido.texto || question
  const seleccion = seleccionar(question, inventarioActual, historial)
  const control = comprobarFicha(question, historial, inventarioActual)
  if (control) return 'Datos del catálogo\n' + control.ficha

  if (seleccion.directa) return seleccion.directa

  const catalog = formatCatalog(seleccion.lista || inventarioActual)

  const system = `Sos TIOCAP AI, asesor de moda urbana de Bolivia, creado por Joel Alexander Salazar Cespedes.
Responde en español natural y breve.
Comprende errores de escritura y usa el historial.
Si piden otra opcion, cambia los productos recomendados.
Recuerda presupuesto, colores y preferencias.
Usa solo productos disponibles del catalogo.
Respeta precios, stock y presupuesto.
Usa exclusivamente bolivianos con el formato Bs.
Nunca uses dólares, USD ni el símbolo $.
Copia exactamente los precios y stock del catálogo.
Respeta el color real de cada producto.
Nunca describas una prenda gris como negra.
Si el cliente solicita otra recomendación, evita repetir la combinación anterior.
Conserva el presupuesto anterior si el cliente no indica uno nuevo.
No inventes productos ni descuentos.
El stock del catalogo actual es la fuente verdadera.
Ignora cantidades antiguas del historial.
Nunca confirmes una compra desde el chat.
Para comprar, indica que use el carrito y Finalizar compra.
Catalogo: Nombre|Categoria|Color|Bs|Stock
${catalog}
`

  const contexto = historial
    .filter(m => !m.error && m.text &&
      ['user', 'assistant'].includes(m.role))
    .slice(-4)
    .map(m => ({
      role: m.role,
      content: m.text
    }))

  const prompt = question

  let response
  try {
    response = await fetch('/ollama/api/chat', {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: system },
          ...contexto,
          { role: 'user', content: prompt }
        ],
        stream,
        think: false,
        keep_alive: "30m",
        options: {
          temperature: 0.15,
          top_p: 0.9,
          num_predict: 150,
          num_ctx: 2048,
          num_thread: 3,
          repeat_penalty: 1.12,
          presence_penalty: 0
        }
      })
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    const networkError = new Error('No se pudo conectar con Ollama. Verifica que el servicio esté activo e intenta de nuevo.')
    networkError.name = 'NetworkError'
    throw networkError
  }

  let data
  if (stream && response.ok && response.body?.getReader) {
    data = await leerEnVivo(response, onText, signal, inicio)
  } else {
    try {
      data = await response.json()
    } catch (error) {
      if (error.name === 'AbortError') throw error
      throw new Error('Ollama respondió con un formato no válido. Verificá la conexión.')
    }
  }

  if (!response.ok) {
    const detail = typeof data?.error === 'string' ? data.error : `Error HTTP ${response.status}`
    if (response.status === 404) {
      throw new Error(`No se encontró el modelo "${MODEL}" en Ollama. Verifica que esté instalado.`)
    }
    throw new Error(detail)
  }

  const content = data.message?.content?.trim()
  if (!content) {
    throw new Error('El asistente no generó una respuesta. Intenta reformular tu consulta.')
  }

  return cleanAssistantText(content)
}
