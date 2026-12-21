<script setup>
import { ref, nextTick } from 'vue'
import { Bot, X, Send, Trash2, Sparkles, Minus, Maximize2, Minimize2 } from 'lucide-vue-next'
import { askAI, MODEL } from '../services/ollama'

const open = ref(false)
const minimized = ref(false)
const maximized = ref(false)

function toggleMinimize() {
  minimized.value = !minimized.value
  maximized.value = false
  if (!minimized.value) scrollDown()
}

function toggleMaximize() {
  maximized.value = !maximized.value
  minimized.value = false
  scrollDown()
}
const question = ref('')
const loading = ref(false)
const chatBody = ref(null)
let controller = null

const welcome = '¡Hola! Soy TIOCAP AI. Soy tu asesor de moda urbana. Puedo recomendarte gorras, ropa y conjuntos según tu estilo y presupuesto.'

const messages = ref([
  { role: 'assistant', text: welcome }
])

async function scrollDown() {
  await nextTick()
  if (chatBody.value) {
    chatBody.value.scrollTop = chatBody.value.scrollHeight
  }
}

function friendlyError(error) {
  if (error.name === 'AbortError') return null
  if (error.name === 'NetworkError' || /Failed to fetch|NetworkError|ECONNREFUSED/i.test(error.message)) {
    return 'No pude conectarme con el asistente de IA. Verifica que Ollama esté encendido e intenta de nuevo.'
  }
  if (/modelo|not found|404/i.test(error.message)) {
    return `No encontré el modelo ${MODEL}. Verifica que esté disponible en Ollama.`
  }
  if (/formato no válido|vacía|no generó/i.test(error.message)) {
    return 'El asistente tuvo un problema al responder. Intenta de nuevo en unos segundos.'
  }
  return 'Ocurrió un problema al consultar el asistente. Intenta nuevamente.'
}

async function send(text = question.value) {
  const value = text.trim()
  if (!value || loading.value) return

  messages.value.push({ role: 'user', text: value })
  question.value = ''
  loading.value = true
  controller = new AbortController()
  const current = controller
  scrollDown()

  try {
    const answer = await tiocapConsultar(value, current.signal)
    if (controller === current) {
      messages.value.push({ role: 'assistant', text: answer })
    }
  } catch (error) {
    const textError = friendlyError(error)
    if (controller === current && textError) {
      messages.value.push({
        role: 'assistant',
        text: textError,
        error: true
      })
    }
  } finally {
    if (controller === current) {
      loading.value = false
      controller = null
      scrollDown()
    }
  }
}

function clearChat() {
  controller?.abort()
  controller = null
  loading.value = false
  question.value = ''
  messages.value = [{ role: 'assistant', text: welcome }]
}

// La vista transitoria no se agrega al historial: evita duplicar la respuesta.
const tiocapAvance = ref('')
let tiocapTurno = 0
async function tiocapConsultar(pregunta, signal) {
  const turno = ++tiocapTurno
  tiocapAvance.value = ''
  try {
    // La pregunta actual ya se añadió al final de la conversación.
    const historialTienda = typeof messages !== 'undefined' && Array.isArray(messages.value)
      ? messages.value.slice(0, -1).filter(m => !m.error).slice(-8) : []
    return await askAI(pregunta, signal, texto => {
      if (turno !== tiocapTurno || signal?.aborted) return
      tiocapAvance.value = texto
      if (typeof scrollDown === 'function') scrollDown()
    }, historialTienda)
  } finally {
    if (turno === tiocapTurno) tiocapAvance.value = ''
  }
}
</script>

<template>
  <button class="ai-launcher" @click="open = !open">
    <Bot :size="28" />
    <span>Asistente IA</span>
  </button>

  <section v-if="open" class="ai-panel"
    :class="{ minimized, maximized }">
    <div class="ai-header">
      <Bot :size="30" />
      <div class="ai-heading">
        <strong>TIOCAP AI</strong>
        <small>IA local · {{ MODEL }}</small>
      </div>
      <button @click="clearChat" title="Limpiar chat">
        <Trash2 :size="18" />
      </button>
      <button @click="toggleMinimize" title="Minimizar o restaurar">
        <Maximize2 v-if="minimized" :size="17" />
        <Minus v-else :size="17" />
      </button>
      <button @click="toggleMaximize" title="Maximizar o restaurar">
        <Minimize2 v-if="maximized" :size="17" />
        <Maximize2 v-else :size="17" />
      </button>
      <button @click="open = false" title="Cerrar">
        <X :size="20" />
      </button>
    </div>

    <div class="ai-messages" ref="chatBody">
      <div v-for="(message, index) in messages"
        :key="index"
        class="ai-message"
        :class="[message.role, { error: message.error }]">
        {{ message.text }}
      </div>

      <div v-if="loading && tiocapAvance" class="ai-message assistant" aria-live="off" style="white-space: pre-wrap">{{ tiocapAvance }}</div>
      <div v-if="loading && !tiocapAvance" class="ai-message assistant loading" aria-live="polite">
        <span class="ai-dots" aria-hidden="true">
          <span></span><span></span><span></span>
        </span>
        <span>TIOCAP AI está escribiendo una recomendación...</span>
      </div>
    </div>

    <div v-if="messages.length === 1" class="ai-suggestions">
      <button @click="send('¿Qué gorras negras tienen disponibles?')">
        Gorras negras
      </button>
      <button @click="send('Tengo un presupuesto de Bs 150, ¿qué me recomiendas?')">
        Presupuesto Bs 150
      </button>
    </div>

    <form class="ai-form" @submit.prevent="send()">
      <input v-model="question"
        placeholder="Escribe tu consulta..."
        :disabled="loading">
      <button type="submit" :disabled="loading || !question.trim()" aria-label="Enviar consulta">
        <Send :size="20" />
      </button>
    </form>

    <div class="ai-footer">
      <Sparkles :size="12" />
      Inteligencia artificial local con Ollama
    </div>
  </section>
</template>

<style scoped>
.ai-launcher {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 90;
  background: #c5a46d;
  color: #111;
  border: 0;
  padding: 16px 22px;
  border-radius: 50px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 800;
  box-shadow: 0 8px 35px #0008;
}
.ai-panel {
  position: fixed;
  bottom: 100px;
  right: 24px;
  width: min(390px, calc(100vw - 48px));
  height: min(520px, calc(100dvh - 125px));
  background: #181818;
  border: 1px solid #c5a46d;
  border-radius: 18px;
  overflow: hidden;
  z-index: 95;
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 50px #0009;
}
.ai-header {
  background: #c5a46d;
  color: #111;
  padding: 17px;
  display: flex;
  align-items: center;
  gap: 10px;
}
.ai-heading { flex: 1; }
.ai-heading strong { display: block; }
.ai-heading small { font-size: 10px; }
.ai-header button {
  background: transparent;
  border: 0;
  color: #111;
  padding: 4px;
}
.ai-messages {
  flex: 1;
  overflow-y: auto;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ai-message {
  padding: 13px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.7;
  max-width: 90%;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.assistant {
  background: #292929;
  color: #eee;
  align-self: flex-start;
}
.user {
  background: #c5a46d;
  color: #111;
  align-self: flex-end;
}
.ai-suggestions {
  padding: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ai-suggestions button {
  background: transparent;
  border: 1px solid #66573e;
  color: #c5a46d;
  padding: 8px;
  border-radius: 20px;
  font-size: 11px;
}
.ai-form {
  display: flex;
  gap: 8px;
  padding: 12px;
  border-top: 1px solid #333;
}
.ai-form input {
  flex: 1;
  min-width: 0;
  background: #252525;
  color: white;
  border: 1px solid #444;
  border-radius: 8px;
  padding: 12px;
  outline: none;
  font-size: 12px;
}
.ai-form button {
  background: #c5a46d;
  color: #111;
  border: 0;
  border-radius: 8px;
  padding: 10px;
}
.ai-form button:disabled { opacity: .5; }
.ai-footer {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 5px;
  font-size: 10px;
  color: #888;
  padding: 0 10px 12px;
}
.ai-loading {
  color: #c5a46d;
  animation: pulse 1s infinite alternate;
}
@keyframes pulse {
  from { opacity: .3; }
  to { opacity: 1; }
}

.ai-header {
  padding: 12px;
  gap: 6px;
}

.ai-heading {
  min-width: 0;
}

.ai-header button {
  cursor: pointer;
  flex-shrink: 0;
  border-radius: 6px;
}

.ai-header button:hover {
  background: #0002;
}

.ai-panel.maximized {
  top: 15px;
  left: 15px;
  right: 15px;
  bottom: 15px;
  width: auto;
  height: auto;
  z-index: 200;
}

.ai-panel.minimized {
  height: auto;
}

.ai-panel.minimized .ai-messages,
.ai-panel.minimized .ai-suggestions,
.ai-panel.minimized .ai-form,
.ai-panel.minimized .ai-footer {
  display: none;
}

.ai-message.error {
  border: 1px solid #d46a6a;
  color: #ffdede;
}

.ai-message.loading {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ai-dots {
  display: inline-flex;
  gap: 4px;
  flex-shrink: 0;
}

.ai-dots span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #c5a46d;
  opacity: .3;
  animation: dotPulse .9s infinite ease-in-out;
}

.ai-dots span:nth-child(2) { animation-delay: .15s; }
.ai-dots span:nth-child(3) { animation-delay: .3s; }

@keyframes dotPulse {
  0%, 80%, 100% { opacity: .25; transform: translateY(0); }
  40% { opacity: 1; transform: translateY(-2px); }
}
</style>
