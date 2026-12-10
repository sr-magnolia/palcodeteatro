# Requirements Document

## Introduction

Palco es una red social para amantes del teatro, inspirada en Letterboxd. Permite registrar, valorar, reseñar y descubrir obras teatrales con soporte para México, Broadway / Off-Broadway, West End y el resto del mundo. Los usuarios pueden documentar dónde vieron cada función, conectar con otros espectadores y, si son artistas o productores, acceder a dashboards propios. El stack es Next.js + TypeScript sobre AWS Amplify, con PostgreSQL vía Prisma ORM, Amazon Cognito para autenticación y S3 para almacenamiento de archivos.

## Requirements

### Requirement 1: Catálogo de obras y producciones

**User Story:** Como usuario, quiero explorar un catálogo de obras y sus producciones independientes, para poder descubrir teatro en México, Broadway, West End y el resto del mundo.

#### Acceptance Criteria

1. El sistema almacena una **obra** con título (ES/EN), sinopsis (ES/EN), género, país de origen, año de estreno y fotos de producción.
2. Una obra puede tener **múltiples producciones** independientes, cada una con su propio teatro, compañía, fechas, elenco, país y ciudad.
3. El sistema permite buscar y filtrar obras por género, país, ciudad, teatro, idioma, compañía y valoración media.
4. Las fichas de obras muestran texto en el idioma activo del usuario; si un campo en ese idioma está vacío, se muestra el texto del otro idioma. La etiqueta que indica el idioma de respaldo es opcional y puede aparecer solo en ciertos contextos de la UI.
5. El catálogo se organiza editorialmente en cuatro secciones: **México**, **Broadway / Off-Broadway**, **West End** y **Resto del mundo**.
6. El sistema indexa teatros de México (Bellas Artes, Insurgentes, Hidalgo, foros alternativos) y el circuito Broadway/Off-Broadway en Nueva York.

---

### Requirement 2: Registro de funciones vistas (diario teatral)

**User Story:** Como espectador, quiero registrar cada función que he visto con su fecha, lugar y sala, para mantener un diario de mi actividad teatral sin importar en qué país vi la obra.

#### Acceptance Criteria

1. Un usuario autenticado puede registrar una **función vista** asociada a una producción, indicando: fecha, país donde la vio, ciudad, teatro y sala (platea, anfiteatro, paraíso; fila y asiento opcionales). El registro puede guardarse aunque el teatro no esté indicado, siempre que la sala esté especificada.
2. El sistema determina si una función es "fuera del país" comparando el `origin_country` del usuario con el `country` registrado en el log de la función (no con el país de la producción).
3. Durante el onboarding, el usuario debe estar completamente autenticado para que las funciones registradas en modo simplificado (teatro y sala opcionales) queden guardadas.
4. El usuario puede adjuntar o editar una nota personal privada a cada función en cualquier momento en que esté autenticado.

---

### Requirement 3: Valoraciones y reseñas

**User Story:** Como espectador, quiero valorar una producción con una puntuación general y por categorías técnicas, y escribir una reseña en el idioma que elija, para compartir mi opinión con la comunidad de forma detallada.

#### Acceptance Criteria

1. El usuario puede asignar una **valoración general** de 0,5 a 5 estrellas a una producción. Si el valor enviado está fuera del rango válido (p. ej. 6,0), el sistema rechaza el envío con un error de validación y deja la valoración sin guardar.
2. El usuario puede puntuar hasta siete **categorías técnicas** de forma independiente (1–5 estrellas o "no opino"): Texto, Interpretación, Dirección, Escenografía, Vestuario, Iluminación y Sonido.
3. La opción "no opino" en una categoría excluye esa puntuación del promedio de la comunidad sin afectar la valoración general.
4. La página de cada producción muestra una **gráfica de radar** con los promedios por categoría, visible solo cuando hay al menos 3 valoraciones en esa categoría.
5. El usuario puede escribir un **texto libre** de reseña (mínimo 0 caracteres) con spoiler-tag opcional.
6. El texto libre puede complementarse con una **plantilla de reseña por rol** (Espectador, Actor/Artista, Productor), con preguntas guía mostradas en el idioma activo de la sesión.
7. Cada reseña almacena un campo `review_language` (`es` | `en`) independiente del idioma de la interfaz del usuario.
8. La página de cada producción permite filtrar reseñas por idioma (ES / EN), mostrando por defecto el idioma preferido del usuario.
9. Una reseña está asociada a una **producción específica**, distinguiendo versiones de la misma obra en distintos teatros.
10. Las reseñas muestran una etiqueta de región: 🇲🇽 México · 🇺🇸 EE. UU. · 🌍 Internacional.
11. El usuario puede dar **like** y dejar **comentarios** en reseñas de otros usuarios.

---

### Requirement 4: Perfil de usuario

**User Story:** Como usuario registrado, quiero tener un perfil público con mis estadísticas, listas y actividad teatral, para que otros usuarios puedan conocer mis gustos y yo pueda hacer seguimiento de mi progreso.

#### Acceptance Criteria

1. El perfil muestra funciones vistas, valoración media, reseñas destacadas, listas personalizadas, wishlist e identidad teatral.
2. El usuario puede configurar su **país de origen** para personalizar la cartelera por defecto, sin restringir qué puede registrar.
3. El usuario puede elegir el **idioma de la interfaz** (ES/EN) de forma independiente al **idioma preferido para escribir reseñas**.
4. El usuario puede crear **listas personalizadas** de obras y una **wishlist** organizable por región.
5. El perfil muestra **estadísticas**: obras vistas por país/ciudad, géneros favoritos, compañías más seguidas y países visitados por teatro.
6. Hasta alcanzar 5 funciones registradas, el perfil muestra un **indicador de progreso** en lugar de estadísticas vacías.
7. El usuario puede **seguir** a otros usuarios, actores y productores, y ver su actividad en un feed.

---

### Requirement 5: Descubrimiento

**User Story:** Como usuario, quiero que la app me proponga obras relevantes para mi región y mis gustos, y que me ayude a descubrir qué está en cartelera cuando viajo, para poder planear mi asistencia al teatro.

#### Acceptance Criteria

1. La página de inicio muestra contenido personalizado según la región del usuario: obras populares esta semana, estrenos próximos y actividad de seguidos.
2. La pestaña **"En cartelera"** ofrece vistas separadas para México, Broadway y resto del mundo.
3. La sección **"De viaje"** muestra obras en cartelera en ciudades fuera del país del usuario para ayudar a planear viajes.
4. El sistema genera **recomendaciones** basadas en obras vistas y valoradas, independientemente del país donde se vieron. Para usuarios sin historial, el sistema genera recomendaciones por defecto basadas en popularidad general.
5. El feed destaca **listas de la comunidad** y reseñas populares.

---

### Requirement 6: Retención diaria

**User Story:** Como usuario frecuente, quiero tener razones para abrir la app entre funciones, para mantener el hábito teatral activo incluso cuando no voy al teatro.

#### Acceptance Criteria

1. El sistema muestra una notificación/tarjeta **"On This Day"** recordando funciones vistas en esta fecha en años anteriores.
2. La app publica diariamente una **pregunta del día** ligada al catálogo. Para que sea válida deben cumplirse de forma independiente: (a) que sea respondible con un tap, (b) que los resultados se agreguen, y (c) que los resultados sean visibles en comunidad. La publicación por sí sola no garantiza ninguna de estas tres condiciones.
3. El sistema mantiene un contador de **racha semanal** de acciones registradas; se reinicia si una semana pasa sin actividad.
4. Al seguir una compañía, el perfil muestra cuántas obras de su **temporada activa** lleva vistas el usuario y cuántas faltan.

---

### Requirement 7: Gamificación — Juegos de identidad teatral

**User Story:** Como espectador, quiero completar juegos de identidad teatral basados en el catálogo real, para hacer mi perfil más expresivo, compartible y útil para las recomendaciones.

#### Acceptance Criteria

1. **Tu reparto ideal:** el usuario elige un único rol de una obra del catálogo. Se muestra en su perfil y alimenta un ranking público semanal de los personajes más deseados.
2. **La obra de las mil veces:** el usuario elige una sola obra que vería sin límite de veces. Puede cambiarla una vez al mes; el historial de elecciones queda en su perfil.
3. **La obra en la que vivirías:** el usuario elige el universo de una obra para habitarlo, con una pregunta de seguimiento opcional (booleano: "¿personaje principal o secundario?"). Genera agrupaciones automáticas de usuarios con el mismo universo.
4. **Elimina una, salva tres:** se presentan cuatro obras ya vistas por el usuario al azar; debe eliminar una y salvar tres. Juego repetible; cada partida genera votos de eliminación/salvación. Tabla pública con obras más eliminadas y más salvadas.
5. **Pasaporte teatral:** se activa y genera el mapa visual interactivo únicamente cuando el usuario ha registrado funciones en más de un país o ciudad (la condición debe cumplirse antes de la activación). Una vez activo, desbloquea insignias por hitos geográficos: Broadway Debut, Foro Alternativo, Espectador Global (3 países), Productor Viajero (misma obra en 2 países), Palco Veterano (50 funciones).
6. Las respuestas a los juegos alimentan el motor de recomendaciones; dos usuarios con ≥ 2 juegos de elección en común se sugieren como "afinidad teatral alta".

---

### Requirement 8: Tarjetas compartibles

**User Story:** Como usuario, quiero generar imágenes listas para compartir en Instagram o WhatsApp sin necesidad de hacer capturas de pantalla, para mostrar mi actividad teatral de forma atractiva.

#### Acceptance Criteria

1. El sistema genera imágenes estáticas en el servidor para: Resumen anual (Wrapped), Playbill firmado, Resultado de juego de identidad e Insignia desbloqueada.
2. Todas las tarjetas incluyen el logo de Palco y un QR al perfil público del usuario.
3. Las tarjetas se pueden generar de forma independiente bajo demanda según la selección del usuario o la plataforma de destino: formato 1080×1920 px (9:16 para stories) y/o 1080×1080 px (1:1 para feed). No es obligatorio generar ambos formatos simultáneamente.

---

### Requirement 9: Roles y permisos

**User Story:** Como plataforma con múltiples tipos de usuario, necesito controlar el acceso a funciones según el rol (Espectador, Actor, Productor, Admin), para que cada tipo de cuenta tenga las herramientas adecuadas a su perfil.

#### Acceptance Criteria

1. El rol **Espectador** es el rol base que todos los usuarios tienen. Incluye diario de funciones, valoraciones, reseñas, listas, wishlist y los cinco juegos de identidad.
2. El rol **Actor / Artista** (cuenta verificada) incluye: panel de audiencia con espectadores únicos por producción, lista de fans más frecuentes (esta funcionalidad está presente únicamente cuando al menos un espectador ha activado el opt-in; sin ningún opt-in activo, la lista no aparece), envío de reconocimiento al fan más frecuente, muro de reseñas de sus producciones, responder reseñas (una por reseña, sin edición posterior) y anunciar actividad futura.
3. El rol **Productor / Compañía** (cuenta verificada) incluye: gestión de producciones propias (con aprobación de admin), dashboard de producción, dinámicas de asistencia (Reto de regreso, Check-in grupal, Crítico de estreno, Maratón de temporada), publicar noticias en la producción, responder reseñas y exportar datos de engagement en CSV.
4. El rol **Admin** tiene control total: CRUD del catálogo, verificación de cuentas, moderación de contenido, gestión de dinámicas, métricas globales, gestión de insignias y asignación de roles.
5. La verificación de Actor y Productor es un flujo de dos pasos: solicitud del usuario → aprobación por admin → asignación del grupo en Amazon Cognito.
6. El campo **"Permitir que actores vean que los he visto"** es opt-in en la configuración del espectador; desactivado por defecto.

---

### Requirement 10: Onboarding

**User Story:** Como usuario nuevo, quiero un flujo guiado de activación que personalice la app desde el primer minuto, para que mi perfil no llegue vacío y la cartelera sea relevante para mí desde el inicio.

#### Acceptance Criteria

1. La primera pantalla pide la selección de idioma (ES/EN), que define tanto la interfaz como el idioma por defecto de las reseñas (ambos modificables después de forma independiente).
2. El onboarding incluye un **wizard de gustos**: selección de géneros favoritos y región principal.
3. El onboarding ofrece un paso de **importación de historial**: registro de obras pasadas en modo simplificado (teatro y sala opcionales).
4. Al terminar, la app sugiere **tres obras en cartelera** cerca de la ciudad del usuario para agregar a la wishlist.
5. El perfil muestra un **indicador de progreso** mientras `funciones_registradas < 5`, independientemente de si el onboarding ha concluido o no. Una vez que el usuario alcanza 5 funciones, el indicador desaparece y se muestran las estadísticas completas.

---

### Requirement 11: Autenticación e internacionalización

**User Story:** Como usuario, quiero poder registrarme con email o con una cuenta de OAuth, y usar la app en español o inglés, para acceder de forma segura desde cualquier contexto.

#### Acceptance Criteria

1. El sistema soporta registro e inicio de sesión con email/contraseña y OAuth mediante Amazon Cognito.
2. La interfaz está completamente disponible en español e inglés. Para ello deben cumplirse conjuntamente: (a) que existan los archivos `/messages/es.json` y `/messages/en.json`, y (b) que **next-intl** esté configurado. Ambas son precondiciones necesarias; ninguna es suficiente por sí sola.
3. El locale activo se guarda en el perfil del usuario en base de datos y se sincroniza con una cookie de sesión; los usuarios no autenticados reciben el locale del header `Accept-Language`.
4. Las fichas de obras tienen campos de texto duplicados por idioma: `title_es`, `title_en`, `synopsis_es`, `synopsis_en`.

---

### Requirement 12: Infraestructura y despliegue

**User Story:** Como equipo de desarrollo, necesitamos una infraestructura serverless en AWS que se despliegue automáticamente al hacer push, para iterar rápido sin gestionar servidores.

#### Acceptance Criteria

1. El frontend y el backend se implementan como una única aplicación **Next.js + TypeScript** desplegada en AWS Amplify Hosting.
2. Las API Routes se ejecutan como funciones Lambda vía Amplify.
3. La base de datos es **PostgreSQL** gestionada con **Prisma ORM** sobre Aurora Serverless v2.
4. El almacenamiento de archivos usa **AWS S3** vía Amplify Storage con AWS SDK v3.
5. El despliegue se activa automáticamente al hacer push a la rama principal (CI/CD vía Amplify Hosting pipelines).

## Glossary

- **Obra (Play):** Texto dramático o partitura que da origen a una o varias producciones. Entidad independiente de cualquier puesta en escena concreta.
- **Producción:** Realización escénica específica de una obra en un teatro, compañía y fechas determinadas. Una misma obra puede tener múltiples producciones simultáneas o sucesivas.
- **Función (Diary Entry):** Registro de que un usuario asistió a una representación concreta de una producción, con fecha, país, ciudad, teatro y sala.
- **Reseña (Review):** Opinión de un usuario sobre una producción, compuesta de valoración general (0,5–5 estrellas), puntuaciones por categorías técnicas y/o texto libre.
- **Categoría técnica:** Uno de los siete aspectos evaluables de una producción: Texto, Interpretación, Dirección, Escenografía, Vestuario, Iluminación y Sonido. Cada uno se puntúa de 1 a 5 o se marca como "no opino".
- **"No opino":** Valor nulo (`NULL`) en una categoría técnica que excluye esa entrada del cálculo del promedio comunitario.
- **Región:** Agrupación editorial del catálogo en cuatro zonas: México, Broadway / Off-Broadway, West End y Resto del mundo.
- **Etiqueta de región:** Indicador visual (🇲🇽 · 🇺🇸 · 🌍) que aparece en cada reseña indicando dónde vio la función el usuario que la escribió.
- **Pasaporte teatral:** Mapa visual interactivo en el perfil que registra los países y ciudades donde el usuario ha visto teatro. Se activa cuando hay funciones registradas en más de un país o ciudad.
- **Insignia (Badge):** Reconocimiento desbloqueado automáticamente al alcanzar un hito específico (ej. Broadway Debut, Espectador Global).
- **Dinámica de asistencia:** Reto o incentivo creado por un Productor para motivar a los espectadores a volver al teatro o a registrar funciones grupalmente.
- **Racha semanal (Streak):** Contador de semanas consecutivas con al menos una acción registrada en la plataforma. Se reinicia si pasa una semana sin actividad.
- **Afinidad teatral alta:** Relación entre dos usuarios que comparten respuesta en al menos dos de los tres juegos de elección (reparto ideal, obra de las mil veces, obra en la que vivirías).
- **opt-in:** Consentimiento explícito del espectador para que los actores puedan ver que los ha visto en vivo. Desactivado por defecto.
- **review_language:** Campo de cada reseña que indica el idioma en que está escrita (`es` o `en`), independiente del idioma de la interfaz del usuario.
- **origin_country:** País de origen configurado en el perfil del usuario, usado para personalizar la cartelera por defecto y determinar si una función fue vista "fuera del país".
