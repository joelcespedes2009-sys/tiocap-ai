# TIOCAP AI

## Tienda inteligente de moda urbana

**Repositorio público** · <https://github.com/joelcespedes2009-sys/tiocap-ai>

[Código de la aplicación y evidencias de esta entrega](https://github.com/joelcespedes2009-sys/tiocap-ai/tree/89738a9f760823e066c329a0cf0435722c1ca223)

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

## Cómo ejecutar la tienda

Usá la carpeta descomprimida `tiocap-ai`. Los comandos se ejecutan desde allí, junto al archivo `package.json`. Si ya tenés el ZIP, podés trabajar sin clonar el repositorio.

En mi máquina virtual usé Linux, Node.js 18.20.4, npm, Python 3 con SQLite, Ollama 0.40.22 y Nginx. Usá una versión de Ollama compatible con Qwen 3.5. La primera instalación requiere conexión a internet para descargar los paquetes y el modelo. La inferencia se realiza en el equipo local.

### 1. Instalar las dependencias

```bash
npm ci
```

### 2. Preparar Ollama

Ejecutá `ollama list`. Si el servicio está apagado, abrí otra terminal, ejecutá `ollama serve` y dejala abierta. La API escucha en `127.0.0.1:11434`.

Si `tiocap-joel:latest` ya está instalado, pasá directamente al punto 3. En una instalación nueva, descargá la base y creá el modelo con el `Modelfile` incluido en el ZIP.

```bash
ollama pull qwen3.5:0.8b
ollama create tiocap-joel:latest -f Modelfile
ollama list
```

El `Modelfile` de la entrega toma la plantilla y los componentes de Qwen del modelo base. Así se puede recrear el asistente aunque Ollama guarde sus archivos en otro directorio. Conserva la instrucción de sistema y los parámetros del asistente.

### 3. Iniciar el inventario

```bash
python3 backend/server.py
```

Dejá esta terminal abierta. Python crea `backend/tiocap.db` con los 18 productos de `backend/products.json` en el primer arranque. La dirección `http://127.0.0.1:3001/health` debe devolver `{"status": "ok"}`. Las compras posteriores quedan registradas en SQLite.

### 4. Abrir la tienda en desarrollo

Desde otra terminal en la misma carpeta, ejecutá el siguiente comando.

```bash
npm run dev
```

Abrí <http://127.0.0.1:5173> o la dirección que indique Vite. Para reproducir la publicación del informe en el puerto 8080, seguí el apartado de Nginx. Vite y Nginx comparten el mismo inventario y el mismo servicio de Ollama.

## Publicación con Nginx en el puerto 8080

En la máquina virtual utilicé Nginx para servir los archivos de `dist` y reenviar las solicitudes del inventario y el chat. Para repetir el despliegue en Debian o MiniOS, mantené abiertos el backend y Ollama. Revisá que el puerto 8080 y el sitio `tiocap-ai` estén disponibles antes de instalar la configuración en una máquina nueva. Si el sitio ya existe, conservá una copia de su configuración antes de actualizarlo.

```bash
npm run build
sudo mkdir -p /var/www/tiocap-ai
sudo cp -a dist/. /var/www/tiocap-ai/
sudo cp deploy/nginx.conf /etc/nginx/sites-available/tiocap-ai
sudo ln -s /etc/nginx/sites-available/tiocap-ai /etc/nginx/sites-enabled/tiocap-ai
sudo nginx -t && sudo systemctl reload nginx
```

El enlace simbólico se crea una sola vez. Si ya apunta al archivo correcto, omití el comando `ln`. Dentro de la máquina virtual abrí <http://127.0.0.1:8080>. Desde otro equipo de la red usá la IP de la máquina virtual y el puerto 8080. La dirección de las capturas corresponde al equipo de la práctica.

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

## Comprobación de la tienda y del asistente

1. Abrí el catálogo, seleccioná Gorras y buscá **Chicago Red**. En una base nueva hay 5 unidades a Bs 130 cada una.
2. Agregá una al carrito, modificá la cantidad, recargá la página y verificá que se mantenga. También podés eliminar el artículo y volver a agregarlo. El carrito se guarda en el navegador.
3. Para reproducir la compra del informe, confirmá dos unidades por Bs 260. Revisá que el carrito quede vacío y que el inventario baje de 5 a 3. Con una base ya utilizada, compará con el stock anterior. La prueba registra una compra simulada.
4. Abrí el asistente y preguntá «¿Cuánto cuesta la gorra Chicago Red y cuántas unidades quedan?». Contrastá la respuesta con la ficha del catálogo. Los saludos breves se contestan en la interfaz y por sí solos no demuestran una consulta a Ollama.
5. Desde otra terminal ejecutá `ollama ps` al recibir la respuesta. Debe aparecer `tiocap-joel:latest`. Si la respuesta mezcla importes, usá el precio del catálogo. El servidor calcula el total con los datos de SQLite.
6. Recargá la tienda y verificá el stock. Para consultar el inventario directamente desde el navegador, abrí `/api/products` en el mismo puerto de la tienda.

## Trabajo con OpenCode

El informe incluye las sesiones, las instrucciones y los resultados. Los registros de las dos tareas se encuentran en `docs/evidencias/opencode-tarea-1.txt` y `docs/evidencias/opencode-tarea-2.txt`. Para usar el chat de la tienda basta con Ollama y el modelo local. El proveedor de OpenCode se usó durante el desarrollo.

## Ajustes posteriores a las capturas del informe

El enlace identifica la revisión de GitHub que documenté en el informe. En esta copia de entrega se hicieron tres ajustes para repetir la prueba en otra máquina.

- El `Modelfile` utiliza la base de Qwen instalada en el equipo. Así evita depender de una ruta de MiniOS.
- En la prueba de la página 14, la IA agregó una conversión que no figuraba en la tienda. En esta versión, `src/services/ollama.js` coteja las consultas sencillas de precio y existencias con el catálogo que acaba de leer. Si la respuesta no conserva las fichas esperadas, se muestra el texto «Datos del catálogo» con los valores que devuelve el inventario. Los saludos se resuelven en la interfaz y las consultas de productos siguen pasando por el modelo local. Las recomendaciones abiertas se generan por partes y todavía requieren revisar las cifras.
- La tipografía Outfit se sirve desde `public/fonts`. Allí se incluye su licencia. La página puede cargarla sin consultar a Google Fonts.

## Alcance

Proyecto académico. Las compras son simuladas y no
procesan pagos bancarios reales.

## Autor

Joel Alexander Salazar Céspedes

Universidad Privada Domingo Savio - 2026.
