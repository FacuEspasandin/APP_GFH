import '../global.css';

import { QueryClient, useQuery } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaInsetsContext, SafeAreaProvider } from 'react-native-safe-area-context';

import * as API from '@/api/endpoints';
import {
  registrarManejadorCierreDeSesion,
  registrarManejadorLimitePlan,
  registrarManejadorSuscripcionVencida,
  useHaySesion,
} from '@/api/cliente';
import { iniciarReporteDeErrores } from '@/api/errores';
import { configurarGoogleSignIn } from '@/api/google-signin';
import { sincronizarPushToken } from '@/api/notificaciones';
import { MS_MAXIMO, opcionesDeshidratado, persistidor } from '@/api/persistencia';
import { activarProteccionDePantalla } from '@/api/proteccion-pantalla';
import { configurarRevenueCat, identificarEnRevenueCat } from '@/api/revenuecat';
import { rutaPaywall } from '@/dominio/plan-gratis';
import { ProveedorAviso } from '@/ui/aviso';
import { useFuentes } from '@/ui/fuentes';
import { MenuInferior } from '@/ui/menu-inferior';
import { activarPantallaCompletaWeb } from '@/ui/pantalla-completa-web';
import { BarraTeclado } from '@/ui/teclado';
import { coloresChrome, ProveedorTema, useTema } from '@/ui/tema';
import { TIPO } from '@/ui/tokens';

/**
 * Demo web: la app corre dentro del iframe del marco de teléfono (ver
 * `demo-web/marco.html`). En un navegador no hay isla ni barra de inicio, así que
 * sin esto el contenido arranca pegado al borde y la pantalla se ve más apretada
 * que en un iPhone. Se fijan los márgenes de un iPhone 15 (isla arriba, barra de
 * inicio abajo); el marco dibuja encima la isla y la barra. Fuera del marco
 * —la demo abierta directo en un teléfono— valen los márgenes reales.
 */
function estaEnElMarco(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    // El marco sólo se dibuja en pantallas anchas (ver el CSS de marco.html); en un
    // teléfono la app ocupa toda la ventana y no hay nada que simular.
    return window.self !== window.top && window.parent.innerWidth > 560;
  } catch {
    return false;
  }
}
const ENMARCADA = estaEnElMarco();
const MARGENES_IPHONE = { top: 59, bottom: 34, left: 0, right: 0 };

function MargenesDelMarco({ children }: { children: React.ReactNode }) {
  if (!ENMARCADA) return <>{children}</>;
  return <SafeAreaInsetsContext.Provider value={MARGENES_IPHONE}>{children}</SafeAreaInsetsContext.Provider>;
}

/* Antes de que se monte nada: un error en el primer render también tiene que
   reportarse. Sin DSN configurado no hace nada — ver `api/errores.ts`. */
iniciarReporteDeErrores();

/* Mismo criterio: el SDK de compras arranca una sola vez, antes de saber quién
   es el médico — RevenueCat empieza anónimo y se identifica después (ver
   `identificarRevenueCatConSesion` más abajo). Sin API key no hace nada. */
configurarRevenueCat();
// Igual criterio: sin client id configurado no rompe el arranque, el botón
// de "Continuar con Google" avisa por consola y queda inerte.
configurarGoogleSignIn();

export default function LayoutRaiz() {
  useEffect(() => activarPantallaCompletaWeb(), []);
  useEffect(() => void activarProteccionDePantalla(), []);

  const [cliente] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // staleTime 0: no tiene sentido servir una versión vieja de un dato
          // clínico. El cockpit se recalcula entero en el backend.
          queries: { staleTime: 0, retry: 1, refetchOnWindowFocus: true },
        },
      }),
  );

  // Al cerrar sesión, la caché de datos en memoria se vacía: ver `cerrarSesionLocal`.
  useEffect(() => registrarManejadorCierreDeSesion(() => cliente.clear()), [cliente]);

  const fuentesListas = useFuentes();

  // Nada se pinta hasta que IBM Plex esté cargada. Renderizar antes muestra la
  // pantalla en la fuente del sistema y la reemplaza medio segundo después: el
  // salto de layout se nota más que la espera.
  if (!fuentesListas) return null;

  return (
    /*
     * Persistente, pero sólo el catálogo: ver `api/persistencia.ts`. Lo que
     * cuelga de un paciente sigue viviendo en memoria, porque un cockpit
     * servido de disco sería una verificación de ayer con cara de hoy.
     */
    <PersistQueryClientProvider
      client={cliente}
      persistOptions={{
        persister: persistidor,
        maxAge: MS_MAXIMO,
        dehydrateOptions: opcionesDeshidratado,
      }}
    >
      <ProveedorTema>
        <SafeAreaProvider>
          <MargenesDelMarco>
          <GestureHandlerRootView style={{ flex: 1 }}>
            {/*
             * Sin `KeyboardProvider` de `react-native-keyboard-controller` a
             * propósito — tercera vuelta con esa librería, y la saco.
             *
             * Historia: un recorte del header se le atribuyó una vez y no era
             * suya (era `headerBackground` del native-stack), así que se
             * reinstaló para que Android tuviera el mismo comportamiento que
             * iOS. Pero las 12 pantallas que la usan se quedaron con
             * `Platform.OS === 'ios' ? 'padding' : undefined` de antes, así
             * que en Android nunca hizo nada — el segundo intento tampoco se
             * completó. El 4/9/2026, con la app corriendo en el emulador de
             * Android Studio (AVD con `hw.keyboard=no`, correctamente
             * configurado), tocar un campo de texto a veces no desplegaba el
             * teclado, en varias pantallas sin patrón de una sola. Es la
             * única pieza de código nativo que sigue tocando activamente el
             * foco/teclado en toda la app, corriendo sobre Reanimated 4 con
             * la New Architecture — una combinación que la librería declara
             * compatible sólo de forma laxa (`>=3.0.0`).
             *
             * Se reemplazó por el `KeyboardAvoidingView` de React Native en
             * las 12 pantallas — mismo `behavior` que ya tenían, así que en
             * Android es un cambio neutro. Se reabre si alguien puede
             * verificar en un dispositivo que el problema no era ésta.
             */}
            {/* Adentro del área segura: el aviso se posiciona contra el borde
                de arriba y necesita el inset del notch. */}
            <ProveedorAviso>
              <Navegacion />
            </ProveedorAviso>
          </GestureHandlerRootView>
          </MargenesDelMarco>
        </SafeAreaProvider>
      </ProveedorTema>
    </PersistQueryClientProvider>
  );
}

function Navegacion() {
  const { oscuro, configuracion } = useTema();
  const router = useRouter();
  const c = coloresChrome(oscuro);

  // La suscripción vencida bloquea toda la app, así que se maneja una vez acá
  // y no pantalla por pantalla. El cliente HTTP lo dispara al recibir el 403.
  useEffect(() => {
    registrarManejadorSuscripcionVencida(() => {
      router.replace('/suscripcion-vencida');
    });

    // `push` y no `replace`: el médico estaba haciendo algo y tiene que poder
    // volver a eso cerrando el paywall. Perder la pantalla donde estaba lo
    // castiga por haber tocado una función paga.
    registrarManejadorLimitePlan((motivo) => {
      router.push(rutaPaywall(motivo) as never);
    });
  }, [router]);

  // Identifica al SDK de RevenueCat con el médico logueado. `['perfil']` es la
  // misma query que ya usan Perfil y Herramientas — React Query la deduplica,
  // así que esto no agrega un request de más. Cubre login fresco (la sesión
  // aparece y la query se habilita) y app reabierta con sesión guardada.
  const haySesion = useHaySesion();

  // Si la sesión se pierde con la app abierta (otro dispositivo entró, el servidor
  // la cerró), se vuelve a Login. Sin esto la pantalla quedaba en «Falta el token
  // de acceso» sin salida. El aviso de «sesión reemplazada» lo muestra Login.
  const hubo = useRef(false);
  useEffect(() => {
    if (haySesion) hubo.current = true;
    else if (hubo.current) {
      hubo.current = false;
      router.replace('/login');
    }
  }, [haySesion, router]);

  const { data: perfil } = useQuery({ queryKey: ['perfil'], queryFn: API.yo, enabled: haySesion });
  useEffect(() => {
    if (perfil?.id) void identificarEnRevenueCat(perfil.id);
  }, [perfil?.id]);

  // Mismo criterio: sincroniza el token de push con lo que diga el
  // interruptor de Perfil → Notificaciones, apenas se conoce la
  // configuración. Corre de nuevo si el médico lo prende o apaga.
  useEffect(() => {
    if (haySesion && configuracion) {
      void sincronizarPushToken(configuracion.notificacionesPush);
    }
  }, [haySesion, configuracion?.notificacionesPush]);

  return (
    <View className="flex-1 bg-paper">
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          // SIN `headerBackground`. Ponerlo hace que el native-stack dibuje
          // la pantalla desde y=0 de la ventana y el header encima: los
          // primeros ~108px de CADA pantalla con header quedaban tapados, y no
          // se llegaba a ellos ni scrolleando porque el ScrollView creía estar
          // en el tope. Costó una tapa de sección entera antes de encontrarlo.
          //
          // Lo que se pierde es un degradado que el propio comentario original
          // describía como imperceptible. El verde sigue saliendo de
          // `headerStyle`. Si alguna vez se quiere el degradado de vuelta, hay
          // que compensar el offset con `useHeaderHeight()` en TODAS las
          // pantallas — no sólo en `Pantalla`— o el recorte vuelve.
          headerStyle: { backgroundColor: c.fondoHeader },
          headerTintColor: c.textoHeader,
          // Familia y no peso: con fuentes estáticas la negrita es otra familia.
          headerTitleStyle: { fontFamily: 'Inter_700Bold', fontSize: TIPO.barra },
          headerBackTitle: 'Atrás',
          contentStyle: { backgroundColor: c.fondoPantalla },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="bienvenida" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        {/* `headerLeft` explícito y no la flecha nativa: a Registro se puede
            llegar sin nada atrás —desde un enlace, o tras cerrar sesión— y en
            ese caso el Stack no dibuja ninguna, dejando la pantalla sin
            salida. Éste siempre vuelve a Bienvenida. */}
        {/* Cabecera propia (rediseño de Figma): blanca, con el título de la
            pantalla en vez de la marca — ver el header inline en `registro.tsx`. */}
        <Stack.Screen name="registro" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="recuperar" options={{ headerShown: false }} />
        {/* Paso 2 de recuperar contraseña: el código del email + la nueva. Sin
            sesión activa, igual que login/recuperar. */}
        <Stack.Screen name="recuperar-confirmar" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño de Figma): blanca, "GFH" chico + cerrar —
            ver el header inline en `paywall.tsx`. */}
        <Stack.Screen name="paywall" options={{ headerShown: false }} />
        <Stack.Screen name="disclaimer" options={{ headerShown: false }} />
        <Stack.Screen name="suscripcion-vencida" options={{ headerShown: false }} />

        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {/* Historial de Vera: dibuja su propio encabezado. Sin registrarla, el
            Stack ponía el suyo y se veía la ruta cruda «chat/historial». */}
        <Stack.Screen name="chat/historial" options={{ headerShown: false }} />

        <Stack.Screen name="crear-paciente" options={{ headerShown: false }} />
        <Stack.Screen name="crear-grupo" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño de Figma) — ver `EncabezadoApp`. */}
        <Stack.Screen name="grupo/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="grupo/[id]/editar" options={{ headerShown: false }} />

        {/* Cabecera propia (rediseño de Figma) en vez del header nativo — ver
            `EncabezadoApp` en `src/ui/encabezado-app.tsx`. */}
        <Stack.Screen name="paciente/[id]" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoApp`. */}
        <Stack.Screen name="paciente/[id]/editar" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="paciente/[id]/agregar-farmaco" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="paciente/[id]/agregar-condicion" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="paciente/[id]/agregar-alergia" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="paciente/[id]/condiciones-alergias" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="paciente/[id]/datos-renales" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="paciente/[id]/datos-hepaticos" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="paciente/[id]/calculadoras" options={{ headerShown: false }} />
        <Stack.Screen name="paciente/[id]/simular" options={{ headerShown: false }} />
        <Stack.Screen name="paciente/[id]/controles" options={{ headerShown: false }} />
        <Stack.Screen name="paciente/[id]/embarazo-lactancia" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño de Figma) — ver `EncabezadoApp`. Quedó
            pendiente desde que se portó el contenido; recién se corrigió en
            la auditoría de coherencia. */}
        <Stack.Screen name="paciente/[id]/historial" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`/`ConsultaPlegada`. */}
        <Stack.Screen name="paciente/[id]/alternativas" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="paciente/[id]/elegir-producto-alternativa" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="paciente/[id]/aceptar-alternativa" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño de Figma): blanca, cerrar + título — ver
            el header inline en `cargar-tratamiento.tsx`. Es un flujo lineal,
            por eso el frame de Figma la llama "Hidden Nav Shell": tampoco
            lleva la barra inferior (ver `SIN_MENU_SUBRUTA` en `menu-inferior.tsx`). */}
        <Stack.Screen name="paciente/[id]/cargar-tratamiento" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño de Figma) — ver `EncabezadoApp`. */}
        <Stack.Screen name="paciente/[id]/hallazgos" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño de Figma) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="prescripcion/[id]" options={{ headerShown: false }} />

        <Stack.Screen name="herramientas/dosis-pediatrica" options={{ headerShown: false }} />
        <Stack.Screen name="herramientas/interacciones" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoApp`. */}
        <Stack.Screen name="herramientas/condicion-alergia" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoApp`. */}
        <Stack.Screen name="herramientas/renal" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoApp`. */}
        <Stack.Screen name="herramientas/hepatico" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoApp`. */}
        <Stack.Screen name="herramientas/ajuste-hepatico" options={{ headerShown: false }} />

        <Stack.Screen name="farmaco/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="farmaco/[id]/renal" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoApp`. */}
        <Stack.Screen name="farmaco/[id]/hepatico" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoApp`. */}
        <Stack.Screen name="farmaco/[id]/embarazo" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoApp`. */}
        <Stack.Screen name="farmaco/[id]/lactancia" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoApp`. */}
        <Stack.Screen name="farmaco/[id]/interacciones" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="farmaco/[id]/monografia/[seccion]" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoApp`. OJO: acá el `id`
            de la ruta es un PrincipioActivo.id, no un ProductoComercial —
            ver el comentario en similares.tsx. */}
        <Stack.Screen name="farmaco/[id]/similares" options={{ headerShown: false }} />

        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="perfil/cuenta" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="perfil/password" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="perfil/sesiones" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="perfil/tema" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="perfil/notificaciones" options={{ headerShown: false }} />
        <Stack.Screen name="perfil/umbral" options={{ headerShown: false }} />
        <Stack.Screen name="perfil/bloqueo" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="perfil/suscripcion" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="perfil/ayuda" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="perfil/legales" options={{ headerShown: false }} />
        {/* Un documento legal completo (?clave=terminos|privacidad|metodologia). Fuera de perfil/ a propósito: se lee también antes de tener cuenta, desde el registro, y ahí no hay menú que mostrar. */}
        <Stack.Screen name="legal" options={{ headerShown: false }} />
        {/* Permisos a terceros, derechos y baja — ver `privacidad.tsx`. */}
        <Stack.Screen name="perfil/privacidad" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="perfil/acerca" options={{ headerShown: false }} />
        {/* Cabecera propia (rediseño) — ver `EncabezadoConTitulo`. */}
        <Stack.Screen name="perfil/eliminar-cuenta" options={{ headerShown: false }} />
        {/* Catálogo de piezas; en producción redirige al inicio. */}
        <Stack.Screen name="dev/componentes" options={{ headerShown: false }} />
      </Stack>

      {/* Fuera del Stack a propósito: así sobrevive a cualquier navegación. */}
      <MenuInferior />

      {/* La barra «Siguiente · Listo» del teclado numérico de iOS: una sola, la
          comparten todos los campos. Ver `ui/teclado.tsx`. */}
      <BarraTeclado />
    </View>
  );
}
