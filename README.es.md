# Palco

> 🇬🇧 [Read this in English](README.md)


Una red social para amantes del teatro, inspirada en Letterboxd. Los usuarios pueden registrar, valorar, reseñar y descubrir obras teatrales en México, Estados Unidos y el resto del mundo, y conectar con otros espectadores sin importar dónde vieron la función.

---

## Stack

| Capa | Tecnología | Servicio AWS |
|---|---|---|
| Frontend | Next.js + TypeScript, Tailwind CSS | Amplify Hosting (CDN global) |
| Backend | Next.js API Routes (serverless) | AWS Lambda vía Amplify |
| Base de datos | PostgreSQL + Prisma ORM | Amplify PostgreSQL (Aurora Serverless v2) |
| Autenticación | Amplify Gen 3 (email + contraseña) | `@aws-amplifygen3/backend-client-js` |
| Almacenamiento de archivos | AWS SDK v3 | Amplify Storage (S3) |
| CI/CD | Git-push deploy | Amplify Hosting pipelines |

> **Por qué Next.js sobre Express:** Amplify despliega Next.js de forma nativa — detecta el framework, construye la app y sirve las API Routes como funciones Lambda sin configuración adicional. Express requeriría un contenedor o una Lambda manual.

---

## Funcionalidades

### Catálogo de obras

- Ficha de cada obra: título, compañía, director/a, elenco, género (drama, comedia, musical, danza, ópera…), país de origen, año de estreno, sinopsis y fotos de producción
- Cada obra puede tener **múltiples producciones** independientes: una versión en CDMX, otra en Broadway, otra en el West End, etc., cada una con su propio teatro, fechas, compañía y elenco
- Búsqueda y filtros por género, país, ciudad, teatro, idioma, compañía y valoración media
- Secciones editoriales por región: **México**, **Broadway / Off-Broadway**, **West End** y **Resto del mundo**

### Geografía y regiones

La plataforma organiza el contenido en tres ámbitos geográficos con identidad propia:

**México**
- Cartelera por ciudad: CDMX, Guadalajara, Monterrey y más
- Teatros nacionales indexados (Bellas Artes, Insurgentes, Hidalgo, foros alternativos…)
- Integración futura con Ticketmaster MX y boletia.com

**Estados Unidos**
- Circuito Broadway (Great White Way) y Off-Broadway en Nueva York
- Circuito nacional (touring productions) con ciudades y fechas
- Integración futura con Telecharge y Broadway.com

**Resto del mundo**
- West End (Londres), teatros europeos, latinoamérica fuera de México y giras internacionales
- Campo de idioma original y idioma de la producción vista (útil para obras en inglés vistas desde México)

### Perfil de usuario

- Registro / login con email o OAuth
- **País de origen del usuario** (México, EE. UU. u otro) para personalizar la cartelera por defecto, sin restringir qué puede registrar
- **Idioma de la interfaz:** español o inglés, configurable en cualquier momento desde ajustes; afecta toda la UI, las plantillas de reseña y las notificaciones
- **Idioma de reseñas preferido:** independiente del idioma de la interfaz — un usuario puede tener la app en inglés y escribir sus reseñas en español, o viceversa
- Diario teatral: log de obras vistas con fecha, ciudad, teatro, sala y nota personal
- Al registrar una función el usuario indica el **país y ciudad donde la vio** — permite a un usuario mexicano registrar una función de Broadway durante un viaje a Nueva York con el mismo flujo que una obra en CDMX
- Valoración de 0,5 a 5 estrellas
- Listas personalizadas (p. ej. "Broadway visto en viajes", "Temporadas en CDMX", "West End pendiente")
- Wishlist de obras pendientes, organizable por región
- Estadísticas: obras vistas por país/ciudad, géneros favoritos, compañías más seguidas, países visitados por el teatro

### Reseñas y actividad social

- Reseñas de texto con spoiler-tag opcional
- Cada reseña está ligada a una **producción específica** (no solo a la obra), de modo que dos reseñas de *Sweeney Todd* — una de la producción del Teatro Insurgentes y otra de Broadway — son comparables pero distinguibles
- Etiqueta de región visible en cada reseña: 🇲🇽 México · 🇺🇸 EE. UU. · 🌍 Internacional
- **Idioma de la reseña:** el usuario elige el idioma en que escribe (español o inglés) de forma independiente al idioma de la obra o la producción; una obra de Broadway puede reseñarse en español, y una obra mexicana puede reseñarse en inglés
- **Filtro de idioma en cada producción:** la página de cada producción permite ver todas las reseñas o filtrar por idioma (ES / EN), para que un usuario mexicano que fue a Broadway encuentre reseñas en español de esa misma función escritas por otros hispanohablantes
- **Preferencia de idioma en el perfil:** el usuario configura su idioma preferido una vez; la app muestra por defecto las reseñas en ese idioma, con opción de ver todas

#### Estructura de la reseña

Cada reseña se compone de dos partes: una valoración por categorías y un texto libre. Ambas son opcionales de forma independiente — el usuario puede dejar solo el texto, solo las categorías, o las dos.

**Valoración por categorías**

Cada categoría se puntúa de 1 a 5 estrellas. Dejarla vacía significa "no opino" y no afecta el promedio de esa categoría ni la valoración general de la producción:

| Categoría | Qué evalúa |
|---|---|
| ✍️ Texto | Dramaturgia, guión, adaptación o libreto |
| 🎭 Interpretación | Trabajo actoral del elenco en conjunto |
| 🎬 Dirección | Propuesta escénica, ritmo y coherencia de la puesta |
| 🏛️ Escenografía | Diseño del espacio, utilería y elementos visuales |
| 👗 Vestuario | Diseño de vestuario y caracterización |
| 💡 Iluminación | Diseño lumínico y uso de la luz como herramienta dramática |
| 🔊 Sonido | Diseño sonoro, musicalización y microfonía |

- La **valoración general** (0,5–5 estrellas, ya existente) permanece como campo separado y es la única que aparece en las cards del catálogo y rankings
- Las categorías generan promedios independientes visibles en la ficha de cada producción, con gráfica de radar que muestra el perfil técnico de la obra según la comunidad
- Un usuario puede filtrar reseñas de una producción por categoría destacada (p. ej. "ver solo reseñas que calificaron Iluminación")

**Texto libre**

- Campo abierto sin estructura obligatoria
- Spoiler-tag opcional que colapsa el texto hasta que el lector lo expanda
- Mínimo 0 caracteres — una reseña puede existir solo con categorías y sin texto

**Plantillas de reseña por rol** — opcional, sustituye o complementa el texto libre:
- *Espectador:* "¿Qué te movió?" · "¿Volverías a verla?" · "¿A quién se la recomendarías?"
- *Actor / Artista:* "¿Qué te enseñó como intérprete?" · "¿Qué decisión de dirección te llamó la atención?"
- *Productor:* "¿Qué decisiones de producción destacarías?" · "¿Qué problema resolvieron de forma creativa?"
- Las preguntas de las plantillas se muestran en el idioma activo de la sesión; el usuario responde en el idioma que eligió para la reseña

#### Consideraciones técnicas de las reseñas

- La tabla `reviews` almacena la valoración general y el texto; las categorías viven en una tabla `review_categories` con columnas `category` (enum) y `score` (smallint nullable) — `NULL` indica "no opino"
- Los promedios por categoría se calculan excluyendo los `NULL`, de modo que una categoría sin votos no arrastra el promedio hacia abajo
- La gráfica de radar se genera en el frontend con los promedios de la comunidad; requiere mínimo 3 valoraciones en la categoría para mostrarse (si hay menos, aparece el texto "pocos datos aún")

- Likes y comentarios en reseñas de otros usuarios
- Seguir a otros usuarios y ver su actividad en un feed
- Reseñas populares y actividad reciente en la página de cada producción

### Descubrimiento

- Página de inicio personalizada según la región del usuario, con obras populares esta semana, estrenos próximos y actividad de seguidos
- Pestaña **"En cartelera"** con vistas separadas para México, Broadway y resto del mundo
- Sección **"De viaje"**: obras en cartelera en ciudades fuera del país del usuario, útil para planear un viaje a Nueva York o Londres
- Recomendaciones basadas en obras vistas y valoradas, sin importar el país donde se vieron
- Listas destacadas de la comunidad

### Retención diaria

La app ofrece razones para abrirse entre funciones, no solo después de ir al teatro:

- **On This Day** — notificación y tarjeta en el perfil recordando funciones que el usuario vio en esta misma fecha en años anteriores
- **Pregunta del día** — una pregunta breve y lúdica ligada al catálogo ("¿qué obra verías esta noche si pudieras?"), respondida con un tap; los resultados se agregan y son visibles en comunidad
- **Racha semanal** — contador visible de semanas consecutivas con al menos una acción registrada (función vista, reseña, juego completado); se reinicia si la semana pasa sin actividad
- **Conteo de temporada** — al seguir a una compañía, la app muestra cuántas obras de su temporada activa lleva vistas el usuario y cuántas faltan

### Gestión de contenido (admin)

- Panel para agregar y editar obras, producciones, compañías, teatros y personas (directores, actores)
- Las producciones se crean bajo una obra existente y se asocian a un país, ciudad y teatro concretos
- Moderación de reseñas

### Onboarding

El flujo de activación guía al usuario nuevo en los primeros cinco minutos para que la app no llegue vacía:

1. **Selección de idioma** — primera pantalla: español o inglés; define tanto la interfaz como el idioma por defecto de las reseñas, ambos modificables después de forma independiente
2. **Wizard de gustos** — selecciona géneros favoritos (musical, drama, danza…) y una región principal; personaliza la cartelera desde el primer acceso
3. **Importar historial** — campo de fecha libre para registrar obras pasadas de golpe, sin obligar a recordar detalles exactos (teatro y sala son opcionales en este modo)
4. **Sugerencia de primer registro** — la app propone tres obras en cartelera cerca de la ciudad del usuario para registrar como "quiero ver"
5. **Perfil mínimo viable** — hasta que el usuario tenga 5 funciones registradas, el perfil muestra un indicador de progreso en lugar de estadísticas vacías

---

## Diseño

- Paleta oscura con acento en dorado o granate, evocando la atmósfera de un teatro
- Tipografía serif para títulos y sans-serif para cuerpo de texto
- Cards de obras con imagen de producción, título y valoración media
- Diseño responsive con la experiencia móvil como prioridad
- Microinteracciones al registrar una obra vista o dar like a una reseña

### Tarjetas compartibles

La app genera imágenes estáticas listas para compartir fuera de la plataforma, sin requerir captura de pantalla:

- **Resumen anual** — tarjeta tipo Wrapped con funciones vistas, países, género favorito y obra del año; se genera cada enero y está disponible todo el año en el perfil
- **Playbill firmado** — tarjeta visual con la portada del playbill, el nombre del artista que firmó y la fecha de la función; diseño que imita la estética de un programa de mano
- **Resultado de juego** — tarjeta por cada juego de identidad completado (p. ej. "Viviría en el mundo de *Into the Woods*")
- **Insignia desbloqueada** — tarjeta de celebración al obtener una insignia nueva (Broadway Debut, Espectador Global…)
- Todas las tarjetas incluyen el logo de Palco y un QR al perfil público del usuario; formato optimizado para stories (9:16) y feed (1:1)

---

## Gamificación

La plataforma incluye cinco juegos de identidad teatral que el usuario completa en su perfil. No son cuestionarios genéricos: cada respuesta se elige directamente del catálogo, lo que genera datos de afinidad reales y hace el perfil visitable y compartible.

---

### 1. 🎭 Tu reparto ideal — *"Si pudieras elegir cualquier papel"*

El usuario elige **un rol de una obra del catálogo** que interpretaría si pudiera actuar. Solo uno, sin cambios.

- Se muestra en el perfil como tarjeta destacada: portada de la obra + nombre del personaje
- Genera un ranking público: "Los 10 personajes más deseados en Palco esta semana"
- Variante social: ver qué personaje eligió cada persona que sigues

**Dato que genera:** afinidad por género dramático, tipo de personaje (protagonista/antagonista/secundario), obra y compañía

---

### 2. 🔁 La obra de las mil veces — *"La verías una y otra vez"*

Una sola obra (cualquier producción del catálogo) que el usuario vería sin límite de veces. Puede cambiarla una vez al mes.

- Aparece en el perfil con contador público: "X personas elegirían esta obra mil veces"
- Las obras más elegidas suben en un ranking semanal de la comunidad
- Al cambiarla queda en el historial del usuario ("antes elegías *Hamilton*")

**Dato que genera:** obra con mayor valor emocional percibido, diferente a la mejor valorada

---

### 3. 🏠 La obra en la que vivirías — *"Su mundo sería el tuyo"*

El usuario elige la obra cuyo universo habitaría: el mundo de *Mamma Mia*, la Verona de *Romeo y Julieta*, la Chicago de los años 20.

- Pregunta de seguimiento (opcional): "¿Serías personaje principal o secundario?" — booleano, sin texto libre
- Genera agrupaciones automáticas: "Otros usuarios que vivirían en el mismo universo"
- Comparación entre amigos: "Tú en *Cabaret*, tu seguido en *Into the Woods*"

**Dato que genera:** preferencia por ambientación, época y tono emocional del mundo ficticio

---

### 4. ✂️ Elimina una, salva tres — *"Kill, Spare, Spare, Spare"*

Se presentan cuatro obras al azar del catálogo (filtradas por las que el usuario ya vio). Debe **eliminar una** y quedarse con las otras tres. Puede jugar las veces que quiera; cada ronda es nueva.

- Cada partida genera un voto de "eliminación" y tres votos de "salvación" para esas obras
- Tabla de resultados pública: las obras más eliminadas y más salvadas de la comunidad
- Modo duelo: dos usuarios comparan sus elecciones en la misma ronda

**Dato que genera:** preferencias comparativas entre obras, útil para recomendaciones con ranking relativo

---

### 5. 🌍 Tu pasaporte teatral — *"Los escenarios que has pisado (como espectador)"*

No es un juego de elección sino de registro: se activa automáticamente conforme el usuario agrega funciones de distintos países y ciudades a su diario.

- Mapa visual interactivo en el perfil con los países y ciudades donde el usuario ha visto teatro
- Insignias desbloqueables por hitos geográficos:
  - 🗽 **Broadway Debut** — primera función registrada en Nueva York
  - 🎪 **Foro Alternativo** — primera función en un foro independiente mexicano
  - 🌐 **Espectador Global** — funciones registradas en 3 países distintos
  - 🔄 **Productor Viajero** — misma obra vista en dos países distintos
  - 🏆 **Palco Veterano** — 50 funciones registradas en total
- Las insignias son visibles en el perfil y se pueden compartir

**Dato que genera:** movilidad teatral del usuario, densidad de registro por región, engagement con el módulo de viajes

---

### Integración de los juegos en el perfil

Cada juego ocupa una tarjeta en la sección **"Mi identidad teatral"** del perfil público. Las respuestas alimentan el motor de recomendaciones: si dos usuarios comparten el mismo rol deseado, la misma obra de las mil veces y el mismo universo, la plataforma los sugiere como "afinidad teatral alta".

---

## Roles de usuario

La plataforma tiene cuatro tipos de cuenta. Un mismo usuario puede combinar roles (p. ej. un actor que también es espectador). Cada rol desbloquea un conjunto de acciones y vistas que los demás no tienen.

---

### 👁️ Espectador *(rol base, todos los usuarios lo tienen)*

Es el núcleo de la plataforma. Acceso completo a todas las funciones de consumo y expresión.

**Acciones exclusivas o destacadas:**
- Diario de funciones vistas con fecha, país, ciudad, teatro y sala
- Valoraciones, reseñas y listas personalizadas
- Colección de playbills con reparto de cada noche
- Los cinco juegos de identidad teatral
- Pasaporte teatral con mapa e insignias
- Wishlist de obras pendientes por región
- Seguir actores, productores y otros espectadores

**Perfil público muestra:**
- Funciones vistas, valoración media, reseñas destacadas
- Identidad teatral (juegos completados)
- Pasaporte con países visitados
- Insignias desbloqueadas

---

### 🎭 Actor / Artista

Cuenta verificada vinculada a una persona del catálogo. La verificación la otorga un admin tras confirmar identidad.

**Acciones exclusivas:**
- **Panel de audiencia:** ve cuántos espectadores únicos han registrado funciones donde él/ella participó, por producción y ciudad
- **"Mis fans más frecuentes":** lista de espectadores que lo han visto más veces en distintas funciones (con consentimiento del espectador — campo de privacidad)
- **Reconocimiento al espectador:** puede enviar un agradecimiento público, una insignia exclusiva o un mensaje directo al espectador que lo ha visto más veces — el momento de reconocimiento entre artista y público es el diferenciador emocional central de la plataforma
- **Muro de reseñas:** ve todas las reseñas de producciones en las que participó, filtradas por producción o fecha
- **Estadísticas de carrera:** ciudades donde ha actuado según el registro de la comunidad, número de espectadores acumulados en Palco, obras con mejor recepción
- **Responder reseñas:** puede dejar una respuesta pública en reseñas de obras donde participó (una por reseña, sin edición posterior)
- **Anunciar actividad:** puede publicar en su perfil próximas funciones, audiciones abiertas o proyectos nuevos

**Perfil público muestra:**
- Créditos de producción enlazados al catálogo
- Estadísticas de audiencia en Palco (espectadores únicos, ciudades)
- Reseñas destacadas de sus obras

---

### 🏭 Productor / Compañía

Cuenta verificada vinculada a una compañía o productora del catálogo.

**Acciones exclusivas:**
- **Gestión de producciones propias:** crear y editar las fichas de sus producciones (sujeto a aprobación de admin para datos sensibles como fechas y precios)
- **Dashboard de producción:** métricas de cada obra — espectadores registrados en Palco, valoración promedio, reseñas por semana, ciudades con mayor interés
- **Dinámicas de asistencia:** crear retos o incentivos para espectadores:
  - *Reto de regreso* — "Vuelve a vernos antes del cierre y desbloquea una insignia exclusiva"
  - *Check-in grupal* — "Si 5 amigos registran la misma función juntos, todos reciben una recompensa digital"
  - *Crítico de estreno* — insignia especial para los primeros N espectadores que registren y reseñen la obra
  - *Maratón de temporada* — insignia para quien vea todas las obras de la temporada de la compañía
- **Publicar noticias y anuncios** en la página de la producción: cambios de elenco, extensiones de temporada, descuentos
- **Responder reseñas** en nombre de la compañía (una por reseña)
- **Exportar datos** de engagement (CSV): espectadores por fecha, valoraciones, ciudades de origen de la audiencia

**Perfil público muestra:**
- Cartelera activa e histórica de la compañía
- Valoración promedio de todas sus producciones
- Dinámicas activas con sus condiciones

---

### 🛡️ Admin

Control total de la plataforma. No es un rol combinable con los anteriores en producción.

**Acciones exclusivas:**
- Verificar y aprobar cuentas de Actor y Productor
- Crear, editar y eliminar cualquier obra, producción, teatro, compañía o persona del catálogo
- Moderar reseñas y comentarios (ocultar, eliminar, marcar como spoiler)
- Gestionar dinámicas de productores (aprobar, pausar, terminar anticipadamente)
- Ver métricas globales de la plataforma: registros nuevos, funciones loggeadas por región, obras más activas
- Gestionar insignias y recompensas de la gamificación
- Asignar y revocar roles a cualquier usuario

---

### Matriz de permisos

| Acción | Espectador | Actor | Productor | Admin |
|---|:---:|:---:|:---:|:---:|
| Registrar función vista | ✅ | ✅ | ✅ | ✅ |
| Escribir reseña | ✅ | ✅ | ✅ | ✅ |
| Juegos de identidad teatral | ✅ | ✅ | ✅ | — |
| Ver quién lo ha visto en vivo | — | ✅ | — | ✅ |
| Crear dinámica de asistencia | — | — | ✅ | ✅ |
| Dashboard de producción | — | — | ✅ | ✅ |
| Responder reseñas de sus obras | — | ✅ | ✅ | ✅ |
| Anunciar próximas funciones | — | ✅ | ✅ | ✅ |
| Editar catálogo global | — | — | — | ✅ |
| Moderar contenido | — | — | — | ✅ |
| Verificar cuentas | — | — | — | ✅ |
| Exportar datos de audiencia | — | — | ✅ | ✅ |

---

### Consideraciones técnicas de roles

- Los roles se almacenan en una tabla `user_roles` con relación muchos-a-muchos, permitiendo combinaciones (espectador + actor)
- Los roles viven en la tabla `user_roles`; las API Routes validan el rol antes de exponer cada endpoint
- La verificación de Actor y Productor es un flujo de dos pasos: solicitud del usuario → revisión y aprobación por admin → registro del rol verificado en `user_roles`
- El campo de privacidad **"Permitir que actores vean que los he visto"** es opt-in en la configuración del espectador; por defecto está desactivado

### Consideraciones técnicas de internacionalización (i18n)

- La interfaz usa **next-intl** para manejar las traducciones ES/EN como archivos de mensajes por locale (`/messages/es.json`, `/messages/en.json`)
- El locale activo se guarda en el perfil del usuario en base de datos y se sincroniza con una cookie de sesión; los usuarios no autenticados reciben el locale detectado por el header `Accept-Language`
- Cada reseña almacena un campo `review_language` (`es` | `en`) independiente del locale del usuario que la escribió
- Las fichas de obras del catálogo tienen campos de texto duplicados por idioma: `title_es`, `title_en`, `synopsis_es`, `synopsis_en`; si un campo en el idioma activo está vacío, se muestra el otro idioma con una etiqueta discreta ("Título en español no disponible")
- Las plantillas de reseña por rol se definen también en ambos idiomas dentro de los archivos de mensajes

---

## Diferenciadores respecto a Letterboxd

- Soporte para obras con **múltiples producciones** (la misma obra en distintos países, teatros y años)
- El diario registra **dónde vio la función el usuario** (país + ciudad + teatro), no solo qué obra vio — un viaje a Broadway queda documentado igual que una noche en el Insurgentes
- Campo **"sala"** en el log (platea, anfiteatro, paraíso, fila y número de asiento opcional)
- Distinción entre **obra de texto, dirección y producción** como entidades separadas en la base de datos
- Contenido editorial diferenciado por región: México, Broadway / Off-Broadway y resto del mundo
- Sección **"De viaje"** para descubrir qué está en cartelera en la ciudad a la que el usuario va a viajar
- **Sistema de roles** (espectador, actor, productor) con acciones y dashboards propios por tipo de cuenta
- **Dinámicas de asistencia** creadas por productores para incentivar la vuelta al teatro
- **Reconocimiento directo** del artista al espectador que más lo ha seguido en vivo
- **Tarjetas compartibles** fuera de la app: resumen anual tipo Wrapped, playbills firmados y resultados de juegos de identidad para Instagram y WhatsApp
- **Onboarding activo** con wizard de gustos e importación de historial para que el perfil no llegue vacío
- **Loop de retención diaria** con On This Day, pregunta del día y racha semanal para usar la app entre funciones, no solo después de ir al teatro
- **Reseñas bilingües** con idioma independiente de la región de la obra — un usuario mexicano puede reseñar Broadway en español y encontrar reseñas en su idioma escritas por otros hispanohablantes de esa misma función
- **Reseñas estructuradas por categoría** (texto, interpretación, dirección, escenografía, vestuario, iluminación, sonido) con valoración independiente por aspecto y opción "no opino" que excluye la categoría del promedio — más información técnica que cualquier reseña de texto libre
- Integración futura con APIs de venta de entradas: Ticketmaster MX, boletia.com, Telecharge (Broadway) y See Tickets (West End)
# palcodeteatro
