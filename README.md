# Mapa de envíos de Managua

El paquete incluye el mapa completo, el buscador de 1,152 ubicaciones y el editor de cinco zonas. La cartografía está integrada en el HTML. Pegá un enlace o un mensaje que contenga una ubicación de Google Maps. Al reconocer el marcador, el mapa muestra el precio y la zona de entrega. También podés usar **Pegar ubicación** y **Copiar precio**. Si el navegador no permite leer el portapapeles, pegá directamente en el campo con Ctrl + V o con la opción Pegar del teléfono.

**Privacidad.** El HTML y la configuración contienen el punto exacto de salida. Quien pueda abrir el mapa podrá verlo y descargarlo. El acceso viene abierto de fábrica. Si el mapa será de uso interno, protegé el acceso con HTTPS y autenticación. Conservá el código en un repositorio privado.

## Elegí cómo servir el mapa

| Uso | Qué desplegar | Cómo abrirlo |
| --- | --- | --- |
| Coolify | El proyecto completo con Dockerfile | Dominio HTTPS del servicio, puerto interno 8080 |
| VPS con Docker Compose | El proyecto completo con compose.yaml | Proxy local hacia http://127.0.0.1:8080 |
| Node.js 22 o superior | El proyecto completo | Ejecutá `node server.mjs` y abrí http://localhost:8080 |
| Nginx, Apache, IIS, ASP.NET Core o uso local | Solo `public/index.html` | Abrí el archivo o publicalo en una carpeta web |

## Cómo se calcula la cotización

La ubicación de Google Maps determina el punto de entrega. Se aplica la tarifa del polígono que lo contiene. El nombre cercano es orientativo. No se calcula el costo de combustible ni el recorrido por carretera. Si recibís una ruta, se busca el destino. Si el enlace solo indica el centro de la pantalla, confirmá la ubicación antes de cotizar. Si no aparece un punto reconocible, abrí el enlace en Google Maps y copiá las coordenadas del marcador.

Para probarlo, pegá `https://maps.google.com/?q=12.114125,-86.296709`. Con las tarifas iniciales verás C$ 130 para San Judas. Al editar la tarifa de la zona 2 y guardar, se actualiza el precio.

- En las tres opciones con servidor se usa el servicio propio `./resolve` de esta aplicación. El proceso consulta Google directamente. Esta opción te permite mantener la resolución de enlaces bajo tu dominio.
- Al abrir únicamente el HTML o servirlo como archivo estático, los enlaces cortos se resuelven mediante [el mapa en línea](https://envios-managua-5-zonas.stony-swift-9917.chatgpt.site). El navegador envía el tipo y el identificador del enlace a su ruta `/resolve`. El servicio los usa para recuperar el punto de Google. El identificador permite conocer la ubicación. Los mensajes completos, la configuración de tarifas y el resto del texto permanecen en el navegador. Esta función requiere internet y que el servicio siga disponible.
- Incluso sin internet, el HTML puede calcular precios al tocar el mapa, buscar un barrio o pegar coordenadas o enlaces largos que contengan el punto.


### Coolify

1. Descomprimí el ZIP. Subí el **contenido** a un repositorio privado con `Dockerfile` en la raíz. Incluí también `.dockerignore`.
2. Creá una aplicación en Coolify desde ese repositorio. Elegí **Dockerfile** como método de construcción y configurá el puerto interno **8080**. La imagen compila el mapa al construirse.
3. Asigná el dominio con HTTPS. Para acceso privado, agregá las variables de ejecución `MAP_USER` y `MAP_PASSWORD` antes del primer despliegue. Elegí una contraseña única y guardala como secreto.
4. Desplegá. El control de salud es `GET /healthz` y devuelve `{"ok":true}`. Abrí el dominio y buscá **San Judas**. Con la configuración original corresponde a la zona 2, C$ 130.

### Docker Compose

Desde el directorio del proyecto, definí las variables de acceso en el entorno de ejecución o en un archivo `.env` privado junto a `compose.yaml`. El archivo `.env` se excluye de Git y de la imagen.

```sh
docker compose up -d --build
docker compose ps
curl http://127.0.0.1:8080/healthz
```

Por defecto, el puerto del host queda en `127.0.0.1:8080`. Podés cambiarlo con `MAP_PORT` y la interfaz con `MAP_BIND`. Para un proxy en el mismo host, conservá la interfaz local. En Coolify con Dockerfile, el proxy se conecta directamente al puerto interno del contenedor.

### Node.js

La entrega ya trae el HTML compilado. No requiere instalar paquetes, base de datos ni clave de API. Desde la carpeta del proyecto, ejecutá lo siguiente.

```sh
node server.mjs
```

El proceso escucha en todas las interfaces en el puerto indicado por `PORT` o en 8080 por defecto. Si lo exponés a internet, usá un proxy con HTTPS. Para restringir el acceso configurá **ambas** variables de entorno, `MAP_USER` y `MAP_PASSWORD`. Si dejás ambas vacías, el mapa queda abierto. Si solo definís una, el servicio se detiene al iniciar. La ruta de salud no pide credenciales.

El servidor responde en `/` y `/index.html`. El navegador consulta `POST /resolve` en el mismo origen solo para enlaces cortos. El servidor envía el identificador a Google y lee la redirección. Necesita acceso HTTPS saliente a `maps.app.goo.gl`, `goo.gl`, `g.co` y `share.google` según el enlace. Si la redirección no trae un punto reconocible, usá las coordenadas. Si usás un prefijo de ruta en el proxy, conservá la barra final de la URL y quitá el prefijo al reenviar tanto el HTML como la ruta de resolución.

### HTML estático

Copiá únicamente `public/index.html` a la carpeta pública. Por ejemplo, en ASP.NET Core con archivos estáticos habilitados, podés usar `wwwroot/envios/index.html` y entrar a `/envios/index.html`. Si tu servidor restringe las conexiones salientes del HTML, permití en `connect-src` el origen del mapa en línea para los enlaces cortos. La protección de acceso depende de tu servidor web. Las variables de Node.js no tienen efecto en el archivo estático. El documento incorpora su propio JavaScript y CSS, por lo que una política que bloquee scripts o estilos en línea requerirá ajustes en tu servidor.

## Configurar las zonas

La salida inicial es Residencial San Andrés. Los radios se miden en línea recta y las áreas se recortan a la cartografía disponible. Las distancias por carretera pueden variar. La búsqueda por nombre sitúa un punto de referencia. Si el domicilio está cerca de un límite, usá su marcador exacto. En un borde compartido se aplica la tarifa interior. Las zonas de agua identificadas y los puntos fuera de cobertura quedan sin cotización automática.

| Zona | Radio inicial | Tarifa | Referencia de prueba |
| --- | --- | --- | --- |
| 1 | Hasta 5 km | C$ 100 | Las Brisas |
| 2 | Más de 5 hasta 10 km | C$ 130 | San Judas |
| 3 | Más de 10 hasta 15 km | C$ 150 | Bello Horizonte |
| 4 | Más de 15 hasta 20 km | C$ 200 | Aeropuerto Augusto C. Sandino |
| 5 | Más de 20 hasta 30 km | C$ 250 | Veracruz |

- Para mover la salida, pulsá **Cambiar** y elegí el nuevo punto. Las cinco zonas se desplazan juntas.
- En **Editar zonas** podés cambiar precios o radios y arrastrar los puntos blancos de un borde. Cambiar el radio de una zona vuelve a hacer circular ese borde.
- **Guardar** conserva los cambios en el navegador y la ruta actual. Una ventana privada o la limpieza de datos puede borrarlos. No hay sincronización automática entre dispositivos.
- Para llevar las tarifas y polígonos a otro navegador, usá **Editar zonas → Exportar ajustes**. En el segundo equipo, elegí **Importar ajustes**, revisá y pulsá **Guardar**.
- Para establecerlos como valores iniciales del despliegue, reemplazá el archivo `config.json` de la raíz por el exportado. Volvé a construir la imagen o ejecutá `node build.mjs` y reiniciá Node. Para alojamiento estático, volvé a copiar el HTML generado. Una configuración distinta usa una nueva versión del almacenamiento local.
- **Descargar mapa** genera un PNG con las tarifas. Revisá la ubicación de salida antes de compartirlo.

Si modificás `config.json` a mano, `origin` usa [latitud, longitud], `rates` contiene cinco precios en córdobas y `distance` contiene cinco radios crecientes en kilómetros. El campo opcional `edges` almacena 24 distancias en metros por zona. Si necesitás volver a cinco círculos, borrá ese campo y conservá los radios. Para preservar contornos irregulares usá el editor.

## Desarrollo y comprobación

```sh
node build.mjs
npm test
```

La compilación valida los parámetros y genera `public/index.html`. Editá los archivos fuente para conservar los cambios al recompilar. Las pruebas verifican también la configuración incluida en el HTML y usan las tarifas originales como referencia para las pruebas geográficas. No requieren acceso a Google.

| Archivo | Función |
| --- | --- |
| `src/plantilla.html`, `src/estilos.css` | Estructura y diseño adaptable |
| `src/cartografia.json` | Datos geográficos locales y puntos de referencia |
| `src/zonas.js` | Proyección, validación, bordes y cálculo de la tarifa |
| `src/mapa.js` | Dibujo del mapa y exportación a PNG |
| `src/interfaz.js` | Búsqueda, edición y persistencia local |
| `src/maps.mjs` | Lectura de coordenadas y enlaces |
| `src/links.mjs`, `src/resolve.mjs` | Extracción y resolución de enlaces cortos de Google |
| `server.mjs` | Servidor HTTP y autenticación opcional |

## Datos cartográficos

La cartografía es una instantánea local. Conservá las atribuciones al redistribuir el mapa. Los datos de [© colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright) se distribuyen bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), a partir del [extracto de Nicaragua de Geofabrik](https://download.geofabrik.de/central-america/nicaragua/). Incluye referencias de [Unidades Territoriales de Nicaragua, SINAPRED](https://services3.arcgis.com/gcPaotyuZyboHMjH/arcgis/rest/services/Unidades_Territoriales_de_Nicaragua/FeatureServer). Las cinco zonas corresponden a criterios de reparto configurables.
