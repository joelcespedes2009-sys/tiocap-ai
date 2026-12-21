# TIOCAP AI

## Tienda inteligente de moda urbana

Proyecto final de Diseño Web II - UPDS 2026.

**Estudiante:** Joel Alexander Salazar Céspedes

**Carrera:** Ingeniería de Sistemas

**Docente:** Ing. Jared Lopez L.

**Ubicación:** Santa Cruz, Bolivia

## Descripción

TIOCAP AI es una aplicación web de comercio electrónico
orientada a la venta de gorras, poleras, pantalones y
sudaderas, con un asistente de inteligencia artificial
ejecutado localmente mediante Ollama.

## Funcionalidades

- Catálogo de 18 productos.
- Búsqueda y filtros por categorías.
- Diseño adaptable a dispositivos móviles.
- Modo claro y oscuro.
- Carrito de compras.
- Registro de compras simuladas.
- Control dinámico de existencias.
- Persistencia de datos mediante SQLite.
- Asistente inteligente con memoria conversacional.
- Recomendaciones según presupuesto, color y estilo.
- Consulta del inventario actualizado mediante IA.
- Modelo personalizado de Ollama.

## Tecnologías utilizadas

| Tecnología | Función |
|---|---|
| Vue 3 | Interfaz de usuario |
| Vite | Desarrollo y compilación |
| JavaScript | Lógica de aplicación |
| CSS | Diseño visual |
| Python 3 | Backend REST |
| SQLite | Base de datos |
| Ollama | Inteligencia artificial local |
| Qwen 3.5 0.8B | Modelo base |
| Nginx | Servidor web y proxy inverso |
| Git y GitHub | Control de versiones |

## Arquitectura

Vue.js se comunica con el backend Python mediante una API
REST. El backend administra el inventario y las ventas
en SQLite.

El asistente consulta el catálogo actualizado y lo
proporciona al modelo local de Ollama para generar
respuestas contextualizadas.

## Requisitos

- Node.js 18 o superior.
- npm.
- Python 3.
- Ollama.
- Git.
- Nginx para el despliegue de producción.

## Instalación

Clonar el repositorio:

    git clone https://github.com/joelcespedes2009-sys/tiocap-ai.git
    cd tiocap-ai

Instalar dependencias:

    npm ci

Iniciar Ollama si el servicio no está activo:

    ollama serve

En otra terminal, descargar el modelo base:

    ollama pull qwen3.5:0.8b

Crear el modelo personalizado:

    ollama create tiocap-joel:latest -f Modelfile

Verificar los modelos:

    ollama list

## Ejecutar el backend

Desde la carpeta del proyecto:

    python3 backend/server.py

La base de datos se genera automáticamente con el
catálogo inicial de 18 productos.

API disponible en:

    http://127.0.0.1:3001

## Ejecutar el frontend

En otra terminal:

    npm run dev

Abrir:

    http://localhost:5173

## Despliegue con Nginx

Compilar el proyecto:

    npm run build

Crear el directorio de publicación:

    sudo mkdir -p /var/www/tiocap-ai

Copiar los archivos compilados:

    sudo cp -a dist/. /var/www/tiocap-ai/

Instalar la configuración de Nginx:

    sudo cp deploy/nginx.conf /etc/nginx/sites-available/tiocap-ai

    sudo ln -sf /etc/nginx/sites-available/tiocap-ai /etc/nginx/sites-enabled/tiocap-ai

    sudo nginx -t

    sudo systemctl reload nginx

Mantener activos el backend Python y Ollama.

Acceder a:

    http://localhost:8080

## Endpoints del backend

| Método | Ruta | Descripción |
|---|---|---|
| GET | /api/health | Estado del servicio |
| GET | /api/products | Inventario actualizado |
| POST | /api/checkout | Registro de compra |
| POST | /ollama/api/chat | Consulta a la IA |

Las rutas anteriores corresponden al acceso mediante
los proxies de Vite o Nginx.

## Modelo de inteligencia artificial

Modelo base: qwen3.5:0.8b

Modelo personalizado: tiocap-joel:latest

El modelo funciona localmente, sin depender de servicios
externos de inteligencia artificial para las consultas
de los clientes.

## Prueba funcional

1. Consultar a la IA el stock de NY Classic Black.
2. Agregar dos unidades al carrito.
3. Finalizar y confirmar la compra.
4. Verificar la disminución del stock.
5. Consultar nuevamente a la IA.
6. Actualizar la página y comprobar la persistencia.

## Alcance

Proyecto académico. Las compras son simuladas y no
procesan pagos bancarios reales.

## Autor

Joel Alexander Salazar Céspedes

Universidad Privada Domingo Savio - 2026.
