 <script setup>
import { ref, computed, watch, onMounted } from 'vue'
import {
  ShoppingBag, Search, Bot, Menu, X,
  Plus, Minus, ArrowRight, Sun, Moon,
  Truck, ShieldCheck, Sparkles
} from 'lucide-vue-next'
import { getProducts, checkout } from './services/inventory'

const products = ref([])
const buying = ref(false)
const inventoryReady = ref(false)
const purchaseMessage = ref('')
const purchaseError = ref(false)
import AIChat from './components/AIChat.vue'

const CART_KEY = 'tiocap-cart'

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed
      .map((item) => {
        const product = products.value.find(p => p.id === item.id)
        if (!product || !Number.isFinite(item.quantity) || item.quantity <= 0) return null
        const quantity = Math.min(Math.floor(item.quantity), product.stock)
        if (quantity <= 0) return null
        return { ...product, quantity }
      })
      .filter(Boolean)
  } catch {
    return []
  }
}

const darkMode = ref(localStorage.getItem('tiocap-theme') === 'dark')
const menuOpen = ref(false)

watch(darkMode, (value) => {
  document.documentElement.dataset.theme = value ? 'dark' : 'light'
  localStorage.setItem('tiocap-theme', value ? 'dark' : 'light')
}, { immediate: true })

const search = ref('')
const category = ref('Todas')
const categories = ['Todas', 'Gorras', 'Poleras', 'Pantalones', 'Sudaderas']
const cart = ref([])
const cartOpen = ref(false)

watch(cart, (value) => {
  localStorage.setItem(CART_KEY, JSON.stringify(value))
}, { deep: true })

const filteredProducts = computed(() =>
  products.value.filter(p =>
    (category.value === 'Todas' || p.category === category.value) &&
    `${p.name} ${p.color} ${p.category}`.toLowerCase().includes(search.value.toLowerCase())
  )
)

const total = computed(() =>
  cart.value.reduce((sum, p) => sum + p.price * p.quantity, 0)
)

const count = computed(() =>
  cart.value.reduce((sum, p) => sum + p.quantity, 0)
)

onMounted(async () => {
  try {
    products.value = await getProducts()
    cart.value = loadCart()
    inventoryReady.value = true
  } catch (error) {
    purchaseError.value = true
    purchaseMessage.value = error.message
  }
})

async function finishPurchase() {
  if (buying.value || !cart.value.length) return

  if (!window.confirm(
    '¿Confirmar compra por Bs ' + total.value + '?'
  )) return

  buying.value = true
  purchaseMessage.value = ''
  purchaseError.value = false

  try {
    const result = await checkout(cart.value)
    products.value = result.products
    cart.value = []
    purchaseMessage.value =
      'Compra exitosa #' + result.sale_id +
      ' | Total: Bs ' + result.total
  } catch (error) {
    purchaseError.value = true
    purchaseMessage.value = error.message
    try {
      products.value = await getProducts()
      cart.value = loadCart()
    } catch {}
  } finally {
    buying.value = false
  }
}

function addToCart(product) {
  if (!inventoryReady.value || buying.value) return
  purchaseMessage.value = '' 
  const item = cart.value.find(p => p.id === product.id)

  if (item) {
    if (item.quantity < product.stock) item.quantity++
  } else if (product.stock > 0) {
    cart.value.push({ ...product, quantity: 1 })
  }

  cartOpen.value = true
}

function removeItem(id) {
  if (buying.value) return
  cart.value = cart.value.filter(p => p.id !== id)
}

function changeQuantity(item, amount) {
  if (buying.value) return
  const next = item.quantity + amount
  if (next <= 0) removeItem(item.id)
  else if (next <= item.stock) item.quantity = next
}
</script>

<template>
  <div class="announcement">
    <Truck :size="15" />
    Envíos a toda Bolivia
    <span>·</span>
    Descubre nuestra nueva colección
  </div>

  <header>
    <a class="logo" href="#">TIO<span>CAP.</span></a>

    <nav :class="{ 'mobile-open': menuOpen }">
      <a href="#" @click="menuOpen = false">Inicio</a>
      <a href="#catalogo" @click="menuOpen = false">Colección</a>
      <a href="#nosotros" @click="menuOpen = false">Nosotros</a>
    </nav>

    <div class="header-actions">
      <button class="theme-button"
        @click="darkMode = !darkMode"
        :title="darkMode ? 'Modo claro' : 'Modo oscuro'"
        :aria-label="darkMode ? 'Activar modo claro' : 'Activar modo oscuro'">
        <Sun v-if="darkMode" :size="22" />
        <Moon v-else :size="22" />
      </button>

      <button class="cart-button" @click="cartOpen = true"
        aria-label="Abrir carrito">
        <ShoppingBag :size="22" />
        <span>{{ count }}</span>
      </button>

      <button class="menu-button"
        @click="menuOpen = !menuOpen"
        aria-label="Abrir menú">
        <X v-if="menuOpen" :size="23" />
        <Menu v-else :size="23" />
      </button>
    </div>
  </header>

  <section class="hero">
    <div class="hero-content">
      <p class="eyebrow">
        <Sparkles :size="16" />
        NUEVA COLECCIÓN 2026
      </p>

      <h1>Tu estilo.<br><span>Tus reglas.</span></h1>

      <p>
        Descubre la moda urbana que define tu personalidad.
        Explora nuestra colección y descubre una nueva
        forma de comprar con inteligencia artificial.
      </p>

      <a class="primary" href="#catalogo">
        Explorar colección
        <ArrowRight :size="18" />
      </a>

      <div class="hero-stats">
        <div>
          <strong>{{ products.length }}+</strong>
          <small>Modelos exclusivos</small>
        </div>
        <div>
          <strong>100 Bs</strong>
          <small>Precios desde</small>
        </div>
        <div>
          <strong>24/7</strong>
          <small>Asistente IA</small>
        </div>
      </div>
    </div>

    <div class="hero-visual">
      <div class="hero-art">
  <img
  :src="'/images/banner-tiocap.jpg?v=3'"
  alt="Colección TIOCAP 2026"
  @error="$event.target.style.display = 'none'"
>
</div>
      <div class="hero-label">
        <Sparkles :size="20" />
        STREETWEAR COLLECTION
      </div>
    </div>
  </section>

  <section class="benefits">
    <div class="benefit">
      <Truck :size="28" />
      <div>
        <strong>Envíos nacionales</strong>
        <small>A toda Bolivia</small>
      </div>
    </div>

    <div class="benefit">
      <ShieldCheck :size="28" />
      <div>
        <strong>Calidad premium</strong>
        <small>Estilo y comodidad</small>
      </div>
    </div>

    <div class="benefit">
      <Bot :size="28" />
      <div>
        <strong>Asistente inteligente</strong>
        <small>Recomendaciones con IA</small>
      </div>
    </div>
  </section>

  <main id="catalogo">
    <div class="section-heading">
      <div>
        <p class="eyebrow">ENCUENTRA TU ESTILO</p>
        <h2>Explora nuestra colección</h2>
        <p class="section-description">
          Diseños para cada personalidad y ocasión.
        </p>
      </div>

      <div class="search">
        <Search :size="19" />
        <input v-model="search" placeholder="Buscar productos..."
          aria-label="Buscar productos">
      </div>
    </div>

    <div class="filters">
      <button v-for="c in categories" :key="c"
        :class="{ active: category === c }"
        @click="category = c">
        {{ c }}
      </button>
    </div>

    <p class="results">
      {{ filteredProducts.length }} productos encontrados
    </p>

    <div class="products">
      <article v-for="p in filteredProducts"
        :key="p.id" class="product">

        <div class="product-image">
          <img :src="p.image" :alt="p.name"
            @error="$event.target.style.display = 'none'">

          <span class="placeholder">TIOCAP.</span>
          <span class="tag">{{ p.category }}</span>
        </div>

        <div class="product-info">
          <small>{{ p.color }}</small>
          <h3>{{ p.name }}</h3>

          <p class="stock-label">
            {{ p.stock > 0 ? p.stock + ' disponibles' : 'Agotado' }}
          </p>

          <div class="product-bottom">
            <strong>Bs {{ p.price }}</strong>

            <button @click="addToCart(p)"
              :disabled="p.stock === 0">
              <Plus :size="18" />
              Agregar
            </button>
          </div>
        </div>
      </article>
    </div>

    <div v-if="!filteredProducts.length" class="empty-state">
      <Search :size="40" />
      <h3>No encontramos productos</h3>
      <p>Prueba con otra búsqueda o categoría.</p>
      <button class="primary"
        @click="search = ''; category = 'Todas'">
        Ver todos los productos
      </button>
    </div>
  </main>

  <section class="ai-promo">
    <div class="ai-promo-icon">
      <Bot :size="48" />
    </div>

    <div>
      <p class="eyebrow">TECNOLOGÍA INTELIGENTE</p>
      <h2>¿No sabes qué estilo elegir?</h2>
      <p>
        Nuestro asistente utiliza inteligencia artificial local
        para recomendarte productos según tus gustos,
        presupuesto y preferencias.
      </p>
      <small>Powered by Ollama · TIOCAP AI</small>
    </div>
  </section>

  <section class="about" id="nosotros">
    <p class="eyebrow">SANTA CRUZ, BOLIVIA</p>
    <h2>Más que moda urbana.</h2>
    <p>
      TIOCAP nace para quienes viven la cultura urbana
      y buscan expresar su personalidad con un estilo propio.
    </p>
  </section>

  <footer>
    <div>
      <strong>TIOCAP.</strong>
      <p>Tu estilo. Tus reglas.</p>
    </div>

    <div>
      <p>Desarrollado por Joel Alexander Salazar Céspedes</p>
      <p>Diseño Web II · UPDS · 2026</p>
    </div>
  </footer>

  <div v-if="cartOpen" class="overlay"
    @click.self="cartOpen = false">

    <aside class="cart">
      <div class="cart-title">
        <h2>Mi carrito ({{ count }})</h2>

        <button @click="cartOpen = false"
          aria-label="Cerrar carrito">
          <X />
        </button>
      </div>

      <div v-if="!cart.length" class="empty-state">
        <ShoppingBag :size="45" />
        <h3>Tu carrito está vacío</h3>
        <p>Agrega tus productos favoritos.</p>
      </div>

      <div v-for="item in cart" :key="item.id"
        class="cart-item">

        <h3>{{ item.name }}</h3>
        <p>Bs {{ item.price * item.quantity }}</p>

        <div class="quantity">
          <button @click="changeQuantity(item, -1)">
            <Minus :size="16" />
          </button>

          {{ item.quantity }}

          <button @click="changeQuantity(item, 1)"
            :disabled="item.quantity >= item.stock">
            <Plus :size="16" />
          </button>

          <button @click="removeItem(item.id)">
            Eliminar
          </button>
        </div>
      </div>

      <div class="total">
        Total: Bs {{ total }}
      </div>

      <p v-if="purchaseMessage"
        role="status"
        :style="{
          color: purchaseError ? '#dc2626' : '#16a34a',
          fontWeight: 'bold',
          padding: '12px 0'
        }">
        {{ purchaseMessage }}
      </p>

      <button v-if="cart.length"
        class="primary"
        style="width:100%; margin-bottom:12px"
        :disabled="buying || !inventoryReady"
        @click="finishPurchase">
        <ShoppingBag :size="19" />
        {{ buying ? 'Procesando...' : 'Finalizar compra' }}
      </button>

      <button class="primary"
        @click="cartOpen = false">
        Seguir comprando
        <ArrowRight :size="18" />
      </button>
    </aside>
  </div>

  <AIChat />
</template>
