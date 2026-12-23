# API de GFH — referencia

Todo lo que hace falta para consumir el backend sin leer el código.

La lista de rutas la comprueba `test/api-documentada.e2e.test.ts` contra el
router de verdad: si aparece un endpoint que no está acá, ese test falla.

---

## 1. Cómo conectarse

| | |
|---|---|
| Base local | `http://localhost:3333` |
| Base desplegada | `https://gfh-backend.onrender.com` |
| Sin prefijo | no hay `/api` ni versionado en la URL |
| Formato | JSON, `content-type: application/json` |
| Autenticación | `Authorization: Bearer <accessToken>` |

**Toda** respuesta viene envuelta, incluidas las de error:

```json
{ "success": true, "data": { }, "message": "" }
```

```json
{ "success": false, "error": { "code": "NO_ENCONTRADO", "message": "Paciente no encontrado." } }
```

El envoltorio lo pone un interceptor global, así que los ejemplos de este
documento describen **lo que va adentro de `data`**.

CORS está cerrado salvo lo que liste `CORS_ORIGENES` (separado por comas). Desde
un teléfono no aplica; desde un navegador, sin esa variable no entra nada.

---

## 2. Errores

`error.code` es un string estable — es lo que hay que mirar, no el `message`,
que está escrito para un humano y puede cambiar.

### Genéricos, derivados del status

| Código | Status | Cuándo |
|---|---|---|
| `DATOS_INVALIDOS` | 400 | falló la validación del cuerpo, de un query o de un parámetro |
| `NO_AUTENTICADO` | 401 | falta el token, venció o no es válido |
| `SIN_PERMISO` | 403 | el recurso no es de este médico |
| `NO_ENCONTRADO` | 404 | no existe, o es de otro médico — no se distingue a propósito |
| `CONFLICTO` | 409 | choque de estado sin código propio |
| `ERROR_INTERNO` | 500 | nunca lleva detalle: el stack queda del lado del servidor |

### Propios: la app tiene que reaccionar distinto a cada uno

| Código | Status | Qué significa | Qué hacer |
|---|---|---|---|
| `ALERGIA_BLOQUEA` | 409 | coincidencia **exacta** y **grave** con una alergia registrada | no se prescribe. No hay confirmación posible |
| `ALERGIA_REQUIERE_CONFIRMACION` | 409 | cruce por **familia** alergénica | reintentar con `confirmarAlergiaCruzada: true` |
| `LIMITE_PLAN_GRATIS` | 403 | el plan gratis no tiene pacientes propios | abrir el paywall |
| `SIN_CONSULTAS_GRATIS` | 403 | se agotaron las diez consultas de restricción | abrir el paywall del contador |
| `SUSCRIPCION_VENCIDA` | 403 | había suscripción y venció | pantalla de bloqueo, **no** paywall |
| `YA_EXISTE` | 409 | email o nombre de usuario tomado |  |
| `TOPE_ALCANZADO` | 422 | el médico llegó al máximo de pacientes (500), fármacos / condiciones / alergias por paciente (60), grupos (50) | avisar el máximo; no reintentar |
| `LIMITE_CHAT_DIARIO` | 403 | 10 consultas a Vera en 24 h | avisar; el tope real se reserva en el servidor antes de llamar al modelo |
| `VERA_OCUPADA` | 429 | ya hay 2 consultas a Vera en curso | esperar la respuesta anterior |
| `LIMITE_FOTOS_DIARIO` | 429 | 30 fotos en 24 h | cargar a mano |
| `REFERENCIA_INVALIDA` | 400 | un id que no existe en el catálogo |  |

`LIMITE_PLAN_GRATIS` y `SUSCRIPCION_VENCIDA` son distintos a propósito: uno
dice «esto se desbloquea pagando» y el otro «perdiste el acceso».

Cuando el error trae código propio, la respuesta incluye además `error.detalle`
con el cuerpo entero — para alergias, ahí van las coincidencias.

---

## 3. Límites de tasa

| Alcance | Límite |
|---|---|
| Global | 120 pedidos por minuto |
| `POST /auth/registro` | 5 por minuto |
| `POST /auth/login` | 10 por minuto |
| `POST /auth/google` | 10 por minuto |
| `POST /auth/refresh` | 30 por minuto |
| `POST /perfil/eliminar-cuenta` | 3 cada 5 minutos |

Al pasarse: **429**, con el código genérico.

---

## 4. Autenticación

El access token dura **15 minutos** (`JWT_ACCESS_TTL`) y el refresh **30 días**.
El refresh **rota**: cada uso devuelve uno nuevo e invalida el anterior.

### `POST /auth/registro`
```json
{ "email": "…", "nombreUsuario": "…", "password": "…", "nombre": "…", "apellido": "…", "dispositivoInfo": "…", "tipoDispositivo": "TELEFONO" }
```
`nombreUsuario`: 3–30, letras, números, `.`, `-`, `_`. `password`: entre 10 y 128.
`tipoDispositivo`: `TELEFONO` (por defecto) o `TABLET`; ver «Una sesión por tipo de
dispositivo» más abajo. Devuelve `accessToken`, `refreshToken` y el médico.

**Tope de cuerpo: 100 KB** en toda la API (8 MiB sólo en `POST /pacientes/:id/foto`);
un cuerpo mayor devuelve **413** antes de autenticar.

### `POST /auth/login`
```json
{ "identificador": "email o nombre de usuario", "password": "…", "dispositivoInfo": "…", "tipoDispositivo": "TELEFONO" }
```
`password`: hasta 128 caracteres. Iniciar sesión cierra la sesión que hubiera viva del
mismo `tipoDispositivo` (ver abajo).

**Bloqueo por cuenta:** 10 contraseñas incorrectas en 15 minutos bloquean el login con
contraseña de esa cuenta durante 15 minutos. Mientras dura, **hasta la contraseña correcta
responde el mismo 401** «Email o contraseña incorrectos» (decir otra cosa delataría que la
cuenta existe o que se acertó). Recuperar la contraseña con el código y entrar con Google
no pasan por este bloqueo, y recuperar la contraseña lo levanta.

### `POST /auth/google`
```json
{ "idToken": "…", "dispositivoInfo": "…", "tipoDispositivo": "TELEFONO" }
```
`idToken` es el id_token que devuelve el SDK nativo de Google en el
teléfono, sin tocar. El backend lo verifica contra la clave pública de
Google (nunca confía en un email mandado a mano). Resuelve la cuenta por
`googleId`; si no existe, por `email` (se vincula a una cuenta existente con
contraseña); si tampoco, crea una cuenta nueva sin contraseña. Devuelve
`accessToken`/`refreshToken`, igual que `/auth/login`.

Apple queda para cuando esté la cuenta de Apple Developer activada — no hay
endpoint todavía.

### `POST /auth/refresh`
```json
{ "refreshToken": "…", "dispositivoInfo": "…" }
```
Rota el token: la sesión nueva ocupa el lugar de la vieja y **no desplaza a nadie**.

- Reuso de un refresh **ya rotado** → **401** y se cierran TODAS las sesiones (señal de robo).
- Dos renovaciones simultáneas con el mismo token: sólo una gana, la otra cuenta como reuso.
- Sesión desplazada por otro dispositivo del mismo tipo → **401** con `error.code`
  `SESION_REEMPLAZADA` y sin cerrar nada más: no es un robo, la app avisa al médico.
- Sesión cerrada a mano, o por cambio de contraseña → **401** sin cerrar las demás.

### `POST /auth/logout` · 🔒
Revoca la sesión actual.

### `GET /auth/yo` · 🔒
El médico: nombre, email, si aceptó el disclaimer y con qué versión, y sus consentimientos
(`terminosVersion`, `consentimientoVeraVersion`, `consentimientoFotoVersion`, cada uno con su
`…At`; `null` = nunca o retirado). Dice además CÓMO entra la cuenta —`tienePassword`,
`tieneGoogle`— sin devolver la contraseña ni el id de Google.

### Una sesión por tipo de dispositivo

Cada cuenta puede tener **una sesión viva por tipo de dispositivo**: un teléfono y una
tablet a la vez, pero no dos teléfonos. Iniciar sesión (`registro`, `login`, `google`)
cierra la anterior del mismo tipo; la app lo declara en `tipoDispositivo`. Es lo que
impide que dos personas usen una misma cuenta paga sin estorbar a quien trabaja con sus
dos equipos. Al desplazar a un dispositivo se le avisa por push.

**Todo endpoint autenticado verifica en cada pedido que la sesión del token siga viva y
que la cuenta esté `ACTIVA`.** Cerrar sesión, cambiar la contraseña, eliminar la cuenta o
ser desplazado invalida el access token de inmediato (antes seguía valiendo hasta 15
minutos). Un token sin `sid` se rechaza. `JWT_ACCESS_TTL` no puede superar 15 minutos.

### `GET /auth/sesiones` · 🔒
Una fila por dispositivo con sesión viva, la más reciente primero.

### `DELETE /auth/sesiones/:id` · 🔒
Cierra esa sesión.

### `POST /auth/password` · 🔒
```json
{ "actual": "…", "nueva": "…" }
```

### `POST /auth/recuperar`
```json
{ "email": "…" }
```
Siempre responde **204**, exista o no una cuenta con ese email, y sin esperar
el trabajo — decir lo contrario, o tardar distinto, permitiría enumerar
cuentas registradas. Si existe y tiene contraseña (una cuenta sólo de Google
no tiene qué recuperar), manda por email un **código de 6 dígitos**, válido 15
minutos, que el médico escribe en la app. Pedir uno nuevo invalida el
anterior. Tope de 5 códigos por hora por cuenta (pasado eso, se ignora en
silencio). Rate limit de 3 por minuto por IP.

### `POST /auth/recuperar/confirmar`
```json
{ "email": "…", "codigo": "123456", "nueva": "…" }
```
`codigo` son exactamente 6 dígitos (si no, **400**). Cambia la contraseña y
cierra todas las sesiones activas, igual que `/auth/password`.

Cada código admite **5 intentos** y cada intento se cuenta, también el
correcto: a los 5 el código deja de servir y hay que pedir otro. Email que no
existe, cuenta sin código vigente, código equivocado, vencido o ya usado →
**401** con el mismo mensaje y el mismo trabajo en el servidor, para que
nada distinga cuentas reales de inventadas.

### `POST /auth/disclaimer` · 🔒
```json
{ "version": "1.1" }
```

### Consentimientos · 🔒

Quedan guardados por médico con la versión del texto aceptado y la fecha. Los de **Vera** y
**foto** mandan datos a un tercero (Anthropic, Google Cloud Vision), así que el backend los
exige: sin el permiso vigente, `POST /chat/mensajes` y `POST /pacientes/:id/foto` responden
**403** `CONSENTIMIENTO_REQUERIDO` con el `tipo`. Subir `VERSION_CONSENTIMIENTO` (en
`shared-types`) vuelve a pedirlo a todos.

| Ruta | Qué |
|---|---|
| `POST /auth/consentimientos` | `{ "tipo": "TERMINOS"|"VERA"|"FOTO", "version": "1.0" }`. **204**. **409** `VERSION_DESACTUALIZADA` si la versión no es la vigente; **400** si el tipo no existe |
| `DELETE /auth/consentimientos/:tipo` | retira `VERA` o `FOTO`. **204**. **400** con `TERMINOS` (se termina eliminando la cuenta) |

Ambos dejan una huella en el rastro de auditoría (`consentimiento VERA aceptado v1.0`).

---

## 5. Pacientes y grupos

🔒 todas. `medicoId` filtra en cada consulta: un id ajeno devuelve **404**, no 403.

### `GET /inicio`
La pantalla de inicio en una sola llamada: grupos, pacientes con su conteo de
hallazgos, y el estado del plan.

### `POST /pacientes`
```json
{
  "nombre": "…", "apellido": "…", "documento": "…",
  "fechaNacimiento": "1948-03-12", "sexo": "M | F | OTRO",
  "grupoId": "uuid",
  "alturaCm": 165, "pesoKg": 60, "creatininaMgDl": 1.8, "clcrMlMin": 24,
  "semanaGestacion": 24, "estaLactando": false
}
```
Obligatorios: nombre, apellido, fechaNacimiento, sexo. Si viene `clcrMlMin`,
pisa al calculado. Sin suscripción devuelve **403 `LIMITE_PLAN_GRATIS`**.

### `GET /pacientes/:pacienteId`
Ficha completa. Acepta también el id del paciente de demostración.

### `PATCH /pacientes/:pacienteId`
Los mismos campos, **todos opcionales**. Lo que no se manda no se toca.

### `DELETE /pacientes/:pacienteId`

### `POST /grupos` · `{ "nombre": "…" }`
### `PATCH /grupos/:id` · `DELETE /grupos/:id`

---

## 6. Cockpit e historial

### `GET /pacientes/:pacienteId/cockpit` · 🔒 · suscripción
El corazón de la app. Corre las cinco verificaciones y devuelve:

- `paciente` — edad, sexo, Clcr con su origen, grado KDIGO, clase Child-Pugh, semana de gestación, lactancia
- `hallazgos[]` — cada uno con `categoria` (`INTERACCION`, `CONDICION`, `AJUSTE_RENAL`, `AJUSTE_HEPATICO`), `rango` (0 contraindicado … 3 informativo), texto y `prescripcionIds`
- `avisos[]` — ausencias de dato, no hallazgos: `SIN_CLCR`, `SIN_CHILD_PUGH`, `SIN_TABLA_HEPATICA`, `SIN_SEMANA_GESTACION`, `FARMACO_LIBRE_CLCR_BAJO`
- `prescripciones[]` — con `espina` (peor rango que lo toca, `null` si ninguno) y `conteoHallazgos`, **ya ordenadas**: gravedad primero, cantidad para desempatar, los fármacos libres al final. Si la ficha del fármaco menciona alcohol o controles, suma `temas` (`alcohol`, `controles`) y `productoComercialId`; no es un hallazgo ni tiene severidad

### `POST /pacientes/:pacienteId/cockpit/simular` · 🔒 · suscripción
```json
{ "quitar": ["prescripcionId"], "agregar": [{ "productoComercialId": "uuid", "via": "ORAL" }] }
```
Cómo quedarían los hallazgos con ese cambio: `aparecen`, `desaparecen`, `siguen`,
`avisos` y `base` (las prescripciones activas sobre las que se calculó).
**No escribe nada.** La dosis no se manda: no cambia ningún hallazgo.

### `POST /pacientes/:pacienteId/aplicar-simulacion` · 🔒 · suscripción
```json
{ "base": ["…"], "quitar": ["…"], "agregar": [{ "productoComercialId": "uuid", "via": "ORAL", "dosis": "5 mg", "frecuencia": "cada 12 h" }], "confirmarAlergiaCruzada": false }
```
Suspende y agrega en una transacción. `409 TRATAMIENTO_CAMBIO` si las activas ya
no son las de `base`; las mismas respuestas de alergia que el alta.

### `GET /pacientes/:pacienteId/controles` · 🔒 · suscripción
Qué controlar según las fichas de lo que toma. `controles[]` agrupa por tipo, con
la frase textual de cada fármaco; `sinDato[]` lista lo libre y lo que no tiene
filas aprobadas. `dePrueba: true` = aprobado sin revisión farmacéutica
(`GFH_SOLO_DATOS_REVISADOS=on` lo oculta). Con `GFH_CONTROLES=off`,
`disponible: false`.

### `GET /pacientes/:pacienteId/cockpit/contexto-offline` · 🔒 · suscripción
El `ContextoCockpit` crudo (sin evaluar), para que la app lo guarde y corra el
mismo motor localmente sin señal. No es el resultado del cockpit — eso lo
calcula el teléfono con `@gfh/motor-clinico`, el mismo paquete que usa el
backend. Los `Map` del contexto (`gruposAlergenicos`, `ajustesRenales`,
`ajustesHepaticos`, `curaciones`) viajan como arrays de `[clave, valor]`;
`fechaNacimiento` y `clcrMedidoAt` como ISO string. 404 para el paciente de
demostración: no se cachea, ya vive en memoria del servidor.

### `GET /pacientes/:pacienteId/historial`
Eventos del paciente, más nuevo primero. `?antesDe=<ISO>` pagina hacia atrás.

---

## 7. Tratamiento

🔒 y suscripción en todas.

### `POST /pacientes/:pacienteId/prescripciones`
```json
{
  "productoComercialId": "uuid",
  "esFarmacoLibre": false, "nombreLibre": "…",
  "dosis": "500 mg", "frecuencia": "cada 8 h", "via": "ORAL",
  "indicacion": "…",
  "confirmarAlergiaCruzada": false
}
```
`productoComercialId` es obligatorio salvo que `esFarmacoLibre` sea `true`, y
entonces lo es `nombreLibre`. **Puede devolver 409** con `ALERGIA_BLOQUEA` o
`ALERGIA_REQUIERE_CONFIRMACION` — ver §2.

`via` es un enum de 16 valores; `NO_ESPECIFICADA` es el neutro.

### `PATCH /prescripciones/:id`
`dosis`, `frecuencia`, `via`, `indicacion`, `estado` (`ACTIVO`, `SUSPENDIDO`, `FINALIZADO`).

### `DELETE /prescripciones/:id`

### `POST /pacientes/:pacienteId/condiciones`
```json
{ "condicionClinicaId": "uuid", "observaciones": "…" }
```
### `DELETE /pacientes/:pacienteId/condiciones/:condicionId`

### `POST /pacientes/:pacienteId/alergias`
```json
{ "tipo": "FARMACOLOGICA | GENERAL", "severidad": "LEVE | MODERADA | GRAVE",
  "principioActivoId": "uuid", "descripcion": "texto libre" }
```
`principioActivoId` si es farmacológica; `descripcion` si es general. Una alergia
general se intenta mapear a un grupo alergénico: si no matchea se registra
igual, sólo que no cruza. **Nunca se inventa la familia.**

### `DELETE /alergias/:id`

### `PATCH /pacientes/:pacienteId/datos-renales`
```json
{ "pesoKg": 60, "creatininaMgDl": 1.8, "clcrMlMin": 24 }
```
Con peso y creatinina calcula por Cockcroft-Gault. `clcrMlMin` pisa al calculado
y queda marcado como ingresado a mano.

### `PATCH /pacientes/:pacienteId/datos-hepaticos`
```json
{ "bilirrubinaPuntos": 1, "albuminaPuntos": 1, "inrPuntos": 1,
  "ascitis": "AUSENTE | LEVE | MODERADA_SEVERA",
  "encefalopatia": "AUSENTE | GRADO_1_2 | GRADO_3_4",
  "bilirrubinaMgDl": 1.0, "albuminaGDl": 4.0, "inr": 1.1 }
```
Los tres de laboratorio llegan como **puntos de 1 a 3**: la escala no distingue
una bilirrubina de 2,4 de una de 2,9. Los valores exactos son opcionales, se
guardan para el historial y —si no vino la banda— también sirven para
clasificar.

Todo es opcional y se fusiona con lo ya cargado. La clase sale sólo con los
cinco criterios; con menos devuelve `clase: null`, `puntos` y `faltan[]`.

---

## 8. Alternativas y carga por foto

🔒 y suscripción.

### `GET /pacientes/:pacienteId/prescripciones/:prescripcionId/alternativas`
Alternativas a ese fármaco, **ya evaluadas contra este paciente**: cada una trae
sus interacciones potenciales con el resto del tratamiento, sus alertas por
condición y su cruce de alergia.

### `GET /pacientes/:pacienteId/alternativas`
Lo mismo para todo el tratamiento.

### `POST /pacientes/:pacienteId/alternativas-aceptadas`
Registra el reemplazo: quién, cuándo y qué reemplazó a qué. La posología la
manda el cliente — el sistema no la inventa.

### `GET /pacientes/:pacienteId/alternativas-aceptadas`

### `POST /pacientes/:pacienteId/foto`
`{ "imagenBase64": "…" }` — no `multipart/form-data`, la imagen viaja en el
cuerpo JSON como base64. OCR vía Cloud Vision (`DOCUMENT_TEXT_DETECTION`);
sin `VISION_API_KEY` configurada responde **501**. Devuelve las líneas leídas
para revisar una por una — **el archivo no se persiste nunca**, ni el texto
crudo; sólo queda un `AuditLog` con el `pacienteId`. El paciente tiene que ser del médico
(**404** si no). Tope de **30 fotos por 24 h** (`LIMITE_FOTOS_DIARIO`, 429): se reserva
antes de llamar a Vision y, si Vision falla, no se cobra del cupo. Ninguna línea se
convierte en prescripción sin confirmación humana.

### `POST /pacientes/:pacienteId/lineas/matchear`
Resuelve texto libre contra el catálogo. Lo que no matchea vuelve marcado como
`requiereBusquedaManual`; nunca se ofrece como fármaco libre por su cuenta.

---

## 9. Catálogo — los datos de los medicamentos

🔒. **Sin** guard de suscripción: la ficha técnica es libre.

### `GET /catalogo/productos`
`?q=<texto>` busca; sin `q` lista paginado con `?desde=<n>` (40 por página).

### `GET /catalogo/productos/indice`
El catálogo entero, mínimo, para buscar en el teléfono sin ir y volver.
Hoy **232 productos, ~56 KB** — el catálogo se limpió el 2026-09-03 (ver
`apps/backend/prisma/limpiar-catalogo.ts`): quedó lo verificado contra ficha
real o lo que ya sostiene una regla de interacción, una alerta o una
alternativa terapéutica cargada; salió la tabla renal SEN cruda sin curar.

### `GET /catalogo/productos/conteo`

### `GET /catalogo/productos/:id`
La ficha **libre**: composición, presentación, familia alergénica, y el
**estado** de cada una de las cinco restricciones (`ok`, `evitar`, `precaucion`,
`ajustar`, `sindato`) con su glosa. El estado sí; el detalle no.

`menciones[]` trae, por principio activo, las frases textuales de la monografía
sobre `alcohol` y `controles`, elegidas por una lista fija de palabras. Con
`GFH_MENCIONES=off` llega vacía y el cockpit no marca ningún fármaco.

### `GET /catalogo/dosis-pediatrica` · 🔒 · suscripción
Las filas de dosis pediátrica aprobadas, por principio activo, con la frase de
la ficha. La cuenta la hace la app. Con `GFH_DOSIS_PEDIATRICA=off`,
`disponible: false`.

### `GET /catalogo/productos/:id/presentaciones`
Otros envases/dosis del mismo producto (mismo nombre y laboratorio) — para la
pestaña "Presentaciones" de la ficha.

### `POST /catalogo/productos/:id/restricciones/:herramienta`
El detalle de **una** restricción. `:herramienta` ∈ `INTERACCIONES`, `RENAL`,
`HEPATICO`, `EMBARAZO`, `LACTANCIA`.

Es `POST` y no `GET` porque **tiene efecto**: descuenta una consulta del cupo
gratis. Un GET que escribe se rompe con el primer prefetch. Devuelve el detalle
más `cupo`. Agotado el cupo: **403 `SIN_CONSULTAS_GRATIS`**.

El cupo es de **diez consultas de por vida**, contadas por par (producto,
herramienta): volver a lo mismo no descuenta otra vez.

### `GET /catalogo/principios-activos` · `?q=`
### `GET /catalogo/principios-activos/indice` — 225 filas, ~36 KB
### `GET /catalogo/principios-activos/:id/similares`
### `GET /catalogo/condiciones` — 27
### `GET /catalogo/grupos-alergenicos` — 13

---

## 10. Herramientas sueltas

🔒, sin suscripción. **No persisten nada**: puro cálculo.

### `POST /herramientas/interacciones`
`{ "principioActivoIds": ["uuid", …] }` — de 2 a 20.

### `POST /herramientas/condicion-alergia`
```json
{ "principioActivoId": "uuid", "condicionIds": [], "grupoAlergenicoIds": [],
  "alergiaPrincipioActivoIds": [], "severidadAlergia": "LEVE | MODERADA | GRAVE", "semanaGestacion": 24 }
```
`alergiaPrincipioActivoIds`: alergia a ESE fármaco (coincidencia exacta, la única que bloquea si
es grave); `grupoAlergenicoIds`: alergia a una familia (nunca bloquea). **Si hay alguna alergia,
`severidadAlergia` es obligatoria** (400 si falta): antes se suponía MODERADA.

### `POST /herramientas/ajuste-renal`
`{ "principioActivoIds": [], "clcrMlMin": 24 }` — o los datos para calcularlo.

### `POST /herramientas/ajuste-hepatico`
`{ "principioActivoIds": [], "clase": "B" }` — o los cinco criterios de
Child-Pugh para calcularla. `principioActivoIds` es opcional: sin fármacos,
la calculadora de la clase sigue siendo libre y `resultados` sale vacío.
Cobertura de tabla por fármaco parcial — ver `docs/data/farmacos-ajuste-hepatico.json`.

### `GET /herramientas/alternativas` · `?principioActivoId=<uuid>`
Alternativas terapéuticas de un fármaco **sin paciente**: a diferencia de las rutas de
alternativas de la sección 8, que siempre parten de un `pacienteId`. Existe para Vera, que
nunca tiene un paciente cargado. Sólo lectura, 🔒, con suscripción. `principioActivoId`
obligatorio y UUID (**400** si falta o no lo es; **404** si no existe).

```json
{ "farmacoOrigen": "Warfarina",
  "alternativas": [ { "nombre": "Apixabán", "razon": "…", "evidencia": "…" } ] }
```

---

## 11. Perfil y suscripción

🔒.

| Ruta | Qué |
|---|---|
| `GET /perfil/configuracion` | preferencias del médico |
| `PATCH /perfil/configuracion` | las mismas, para guardarlas |
| `PATCH /perfil/datos` | nombre, apellido, email. **Cambiar el email exige `password`** (la actual; **409** si falta o no coincide, y en una cuenta de sólo Google): cierra las otras sesiones, deja el email sin verificar y avisa por push |
| `GET /perfil/plan` | lo que la app necesita para decidir si muestra el paywall: `vigente`, `pacientes`, `limitePacientes`, `puedeCrearPaciente`, `consultas` |
| `GET /perfil/suscripcion` | estado, plan y vencimiento |
| `POST /perfil/eliminar-cuenta` | vuelve a probar quién sos: `{ "password" }` en una cuenta con contraseña, `{ "googleIdToken" }` (un id_token recién emitido de la misma cuenta de Google) en una que entra sólo por Google. **204**; **409** si no se prueba. **Se puede con una suscripción vigente**: el cobro sigue hasta cancelarla en la tienda, y la app lo avisa antes |
| `GET /perfil/pacientes/:pacienteId/condiciones-alergias` | las dos listas de un paciente |
| `POST /perfil/push-token` | `{ "token": "ExponentPushToken[…]", "plataforma": "IOS"\|"ANDROID" }`. **204** |
| `POST /perfil/push-token/eliminar` | `{ "token": "…" }` — da de baja ese dispositivo. **204**, aunque el token sea de otro médico o no exista |

### `POST /webhooks/revenuecat`
**Sin JWT.** La única fuente de verdad de la suscripción: el backend nunca
confía en lo que reporta la app.

Se ignoran (200, `aplicado: false`): eventos con `id`/`type` que no son texto, tipos no
manejados, eventos de un entitlement que no es `premium`, eventos **más viejos que el último
aplicado** (`event_timestamp_ms`) y, con `REVENUECAT_RECHAZA_SANDBOX=true`, los de `SANDBOX`
(apagado por defecto: encenderlo cuando las tiendas aprueben la app, porque los revisores compran en sandbox). Una `CANCELLATION` con `cancel_reason:
CUSTOMER_SUPPORT` (reembolso) corta el acceso de inmediato; una normal lo deja hasta el fin
del período pago. `TRANSFER` le quita el acceso a las cuentas de origen (`transferred_from`)
y no abre nada al destino: el evento no trae el período.

### `GET /ayuda/faq`
🔒. Las preguntas frecuentes de la pantalla de Ayuda, servidas desde el backend (no viven en
el bundle de la app: cambiar una es editar `docs/data/ayuda-faq.json` y redeployar, sin build
nuevo). Devuelve un arreglo, sin paginar:
```json
[ { "pregunta": "…", "respuesta": "…" } ]
```

### `GET /ayuda/problemas`
🔒. Los problemas frecuentes, con su categoría, para el buscador y los filtros de la pantalla
de Ayuda (`docs/data/ayuda-problemas.json`):
```json
[ { "categoria": "…", "titulo": "…", "descripcion": "…" } ]
```

### `POST /ayuda/reportes`
🔒. Manda por email (Resend) un reporte de error o una sugerencia a la casilla del equipo.
Tope de **3 por minuto**. **204**, sin cuerpo.
```json
{ "nombre": "Ana", "apellido": "Pérez", "telefono": "099123456",
  "correo": "ana@ejemplo.com", "tipo": "ERROR | SUGERENCIA", "descripcion": "…" }
```
Largos: nombre y apellido hasta 80, teléfono hasta 30, descripción hasta 2000 caracteres.
Sin `RESEND_API_KEY` o si Resend falla responde **503**: acá el envío ES la función, así que
nunca se finge uno que no pasó.

### `POST /chat/mensajes`
🔒 · **suscripción** (Vera es de pago). Una pregunta a Vera, el asistente con IA. Responde
**sólo con lo que devuelven las herramientas deterministas** del motor clínico (interacciones,
condición/alergia, ajuste renal y hepático, alternativas, ficha técnica): nunca decide
severidad, dosis ni interacciones de memoria. **200** (no 201: no es un alta, es una consulta).
```json
{ "sessionId": "uuid (opcional: sin él se abre una conversación nueva)", "pregunta": "…" }
```
`pregunta`: de 1 a 2000 caracteres, sin el carácter NUL (U+0000) ni caracteres UTF-16 sueltos (**400**).
Respuesta:
```json
{ "sessionId": "uuid", "respuesta": "…",
  "toolsUsadas": [ { "tool": "ajuste_renal", "input": {}, "encontrado": true } ] }
```
`toolsUsadas` es de dónde salió lo respondido: la app lo muestra como chips de fuente, y una
respuesta con la lista vacía se marca como «no consultó los datos de GFH». `encontrado` sólo
viene en `ficha_tecnica`.

Límites, todos del servidor: **15 por minuto**; **10 consultas por 24 h** por médico
(**403 `LIMITE_CHAT_DIARIO`**), reservadas ANTES de llamar al modelo y devueltas si el modelo
falla; **2 en curso a la vez** (**429 `VERA_OCUPADA`**). Sin `ANTHROPIC_API_KEY`, **503**.

### `GET /chat/sesiones`
🔒 · suscripción. Las últimas 20 conversaciones del médico, más recientes primero, para el
historial. Una conversación sin mensajes no aparece.
```json
[ { "id": "uuid", "titulo": "…", "createdAt": "…", "cantidadMensajes": 4 } ]
```

### `GET /chat/sesiones/:id/mensajes`
🔒 · suscripción. Los mensajes de una conversación, para retomarla. `:id` tiene que ser UUID
(**400**). **404** si no existe **o es de otro médico**: la misma respuesta para las dos, para
no revelar cuál pasó.
```json
{ "sessionId": "uuid", "titulo": "…",
  "mensajes": [ { "id": "uuid", "rol": "USUARIO | ASISTENTE", "contenido": "…", "toolsUsadas": [] } ] }
```

### `GET /salud`
Sin autenticación. Para el health check del hosting.

---

## 12. Probarla en un minuto

Con el backend levantado (`pnpm backend dev`, puerto 3333):

```bash
TOKEN=$(curl -s -X POST http://localhost:3333/auth/login -H 'content-type: application/json' -d "{\"identificador\":\"demo@gfh.app\",\"password\":\"$GFH_DEMO_PASSWORD\"}" | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.accessToken')
```

Y de ahí en adelante, siempre con `-H "authorization: Bearer $TOKEN"`:

```bash
curl -s -H "authorization: Bearer $TOKEN" 'http://localhost:3333/catalogo/productos?q=ibupro'
```

El índice entero del catálogo, que es de donde salen los datos de medicamentos:

```bash
curl -s -H "authorization: Bearer $TOKEN" http://localhost:3333/catalogo/productos/indice
```

La ficha libre de un producto, con el estado de sus cinco restricciones:

```bash
curl -s -H "authorization: Bearer $TOKEN" http://localhost:3333/catalogo/productos/<id>
```

El detalle de una restricción — **descuenta una consulta del cupo**:

```bash
curl -s -X POST -H "authorization: Bearer $TOKEN" http://localhost:3333/catalogo/productos/<id>/restricciones/RENAL
```

---

## 13. Lo que todavía no está

Honestidad sobre el estado, para que nadie lo descubra integrando:

- **Sin OpenAPI.** Este documento y el test que lo verifica son el contrato.
- **Sin versionado en la URL.** Un cambio incompatible rompe a los clientes
  viejos; hoy el único cliente es la app y se despliegan juntos.
- **Ajuste hepático sin datos.** 0 filas. La categoría responde
  `SIN_TABLA_HEPATICA` en vez de suponer.
- **Catálogo comercial incompleto.** 7 de 232 productos tienen laboratorio.
- **Contenido clínico sin validar.** 507 alertas por condición y 271
  alternativas, **0 aprobadas** por farmacéutico. El motor las usa igual y las
  marca como `PENDIENTE`: esconderlas sería ocultar riesgo.
- **Interacciones desde archivo**, no desde la base: 29 reglas que expanden a
  638 pares, cargadas al arrancar. Si el archivo está mal, la app **no arranca**
  — un catálogo a medias no falla con un error, falla mostrando de menos.
