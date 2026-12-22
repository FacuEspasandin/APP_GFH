import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { Cockpit, Hallazgo } from '@/api/tipos';
import * as API from '@/api/endpoints';
import { rutaEditarPrescripcion } from '@/dominio/cockpit';
import { rutaPaywall } from '@/dominio/plan-gratis';
import {
  agruparHallazgos,
  descripcionDeVista,
  filtrarAvisos,
  filtrarHallazgos,
  mensajeVacio,
  noEvaluadoDelFarmaco,
  TITULO_CATEGORIA,
  tituloDeVista,
  vistaDesdeParams,
  type FilaAgrupada,
} from '@/dominio/hallazgos';
import { BotonAvatar, EncabezadoApp } from '@/ui/encabezado-app';
import { SkeletonLista } from '@/ui/estados-sistema';
import { Icono } from '@/ui/iconos';
import { AvisoPeligro, Boton, Pantalla, TituloConEtiqueta } from '@/ui/kit';
import { useSuspenderPrescripcion } from '@/ui/suspender-prescripcion';
import { ControlRefrescar, useRefrescar } from '@/ui/refrescar';
import { ResultadoConsulta } from '@/ui/resultado-consulta';
import { Superficie } from '@/ui/superficie';
import { EtiquetaEstado } from '@/ui/severidad';
import {
  CATEGORIA_HALLAZGO,
  colorEspina,
  COLOR_SEVERIDAD,
  viaLegible,
  type CategoriaHallazgo,
  type RangoGravedad,
  TITULO_TEMA,
} from '@gfh/shared-types';
import { useColores } from '@/ui/tema';

/**
 * Detalle de hallazgos: todos, por categoría, por fármaco o los avisos.
 *
 * Una sola pantalla para los cuatro cortes: la diferencia es qué se filtra, no
 * cómo se muestra. Duplicarla en seis archivos sería seis lugares donde la
 * espina puede quedar de un color distinto.
 *
 * Qué se filtra está en `@/dominio/hallazgos` y no acá. Era un ternario
 * anidado adentro del JSX y le faltaba el caso «sin parámetros» —el que usa
 * «Ver los N hallazgos»—, que caía en el filtro por fármaco con el id vacío:
 * el cockpit decía 11 y la pantalla decía que no había ninguno. Un filtro que
 * devuelve vacío no tira ningún error y no lo ve ningún barrido.
 */
export default function Hallazgos() {
  const params = useLocalSearchParams<{
    id: string;
    categoria?: string;
    prescripcion?: string;
    avisos?: string;
  }>();
  const id = params.id;
  const vista = vistaDesdeParams(params);
  const router = useRouter();
  const colores = useColores();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['cockpit', id],
    queryFn: () => API.cockpit(id),
    enabled: Boolean(id),
  });
  const refresco = useRefrescar([['cockpit', id]]);

  const derecha = <BotonAvatar onPress={() => router.push('/(tabs)/perfil')} />;

  // Al suspender desde acá el fármaco deja de existir en esta vista: se vuelve al
  // cockpit, donde el «Deshacer» sigue a la vista.
  const suspender = useSuspenderPrescripcion(id, { alSuspender: () => router.back() });

  // Mismo criterio que el cockpit con el paciente de demostración: se mira
  // entero, pero cualquier acción que lo toque abre el paywall.
  const accionSobrePaciente = (ruta: string) =>
    router.push((data?.esDemostracion ? rutaPaywall('paciente') : ruta) as never);

  if (isLoading) {
    return (
      <View className="flex-1 bg-paper">
        <EncabezadoApp derecha={derecha} />
        <SkeletonLista filas={4} />
      </View>
    );
  }
  if (error || !data) {
    return (
      <View className="flex-1 bg-paper">
        <EncabezadoApp derecha={derecha} />
        <Pantalla>
          {/* Con "reintentar", y distinguiendo «sin señal» de «falló del otro
              lado»: antes el error quedaba sin salida. */}
          <ResultadoConsulta
            cargando={false}
            error={error ?? new Error('No se pudo cargar.')}
            onReintentar={() => void refetch()}
          >
            {null}
          </ResultadoConsulta>
        </Pantalla>
      </View>
    );
  }

  const nombres = new Map(data.prescripciones.map((x) => [x.id, x.nombre]));

  const titulo = tituloDeVista(vista, (pid) => nombres.get(pid));
  const lista = filtrarHallazgos(vista, data.hallazgos);
  // Los avisos de esta categoría o fármaco van acá y no en el cockpit:
  // pertenecen al detalle, no al resumen.
  const avisosRelevantes = filtrarAvisos(vista, data.avisos);

  const prescripcionActual =
    vista.tipo === 'prescripcion'
      ? (data.prescripciones.find((x) => x.id === vista.prescripcionId) ?? null)
      : null;

  // Sólo en la vista de un fármaco: es donde «sin hallazgos» se lee como «está
  // bien» y puede ser, en realidad, que no se evaluó.
  const noEvaluado = noEvaluadoDelFarmaco(prescripcionActual, data.avisos);

  /*
   * Entrando por una categoría, las cuatro se alternan con los chips de arriba.
   *
   * Antes, ver otra verificación del mismo paciente era volver al cockpit y
   * tocar otra tarjeta. Comparar interacciones contra ajuste renal —que es lo
   * que se hace cuando algo no cierra— eran cuatro toques.
   *
   * Sólo en esta vista. Por fármaco, por avisos y en «todos» no hay entre qué
   * alternar, y una barra que a veces hace algo y a veces no se siente rota.
   */
  if (vista.tipo === 'categoria') {
    return (
      <PorCategoria
        pacienteId={id!}
        inicial={vista.categoria}
        data={data}
        nombres={nombres}
        onAlternativas={(pid) =>
          router.push(`/paciente/${id}/alternativas?prescripcion=${pid}` as never)
        }
      />
    );
  }

  return (
    <View className="flex-1 bg-paper">
      <EncabezadoApp derecha={derecha} />
      <ScrollView
        contentContainerClassName="px-margen pb-6 pt-3"
        removeClippedSubviews={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <ControlRefrescar refrescando={refresco.refrescando} onRefrescar={refresco.onRefrescar} />
        }
      >
        <Text className="text-fila font-fuerte text-ink">{titulo}</Text>
        <Text className="mb-4 mt-1 font-sans text-meta leading-5 text-ink-suave">
          {descripcionDeVista(vista)}
        </Text>

        <AlertaCriticaHallazgos lista={lista} />

      {prescripcionActual ? (
        <Superficie className="mb-4 px-3.5 py-3">
          <Text className="text-body font-medio text-ink">{prescripcionActual.nombre}</Text>
          <Text className="font-sans mt-0.5 text-meta text-ink-suave">
            {[
              prescripcionActual.dosis,
              prescripcionActual.frecuencia,
              /* `viaLegible` devuelve null en NO_ESPECIFICADA y el filtro la
                 saca: antes salía «vía no_especificada», con guión bajo, que es
                 el enum crudo pasado a minúsculas. */
              viaLegible(prescripcionActual.via),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          {/* Las dos acciones a la vista, una al lado de la otra. «Suspender» en
              rojo suave: saca el fármaco de las verificaciones (no lo borra) y
              tiene que leerse distinto de «Editar». */}
          <View className="mt-3 flex-row gap-2.5">
            <View className="flex-1">
              <Boton
                variante="secundario"
                icono="editar"
                onPress={() =>
                  accionSobrePaciente(rutaEditarPrescripcion(id!, prescripcionActual))
                }
              >
                Editar
              </Boton>
            </View>
            <View className="flex-1">
              <Boton
                variante="destructivoSuave"
                icono="prohibido"
                onPress={() => (data.esDemostracion ? accionSobrePaciente('') : suspender.pedir(prescripcionActual))}
              >
                Suspender
              </Boton>
            </View>
          </View>
          {prescripcionActual.temas?.length ? (
            <Pressable
              onPress={() => router.push(`/farmaco/${prescripcionActual.productoComercialId}` as never)}
              accessibilityRole="button"
              className="mt-3 min-h-11 flex-row items-center justify-between border-t border-line pt-2.5"
            >
              <Text className="text-meta font-medio text-primary">
                Ver en la ficha: {prescripcionActual.temas.map((t) => TITULO_TEMA[t].toLowerCase()).join(' y ')}
              </Text>
              <Icono nombre="chevron" tamano={15} color={colores.tenue} />
            </Pressable>
          ) : null}
        </Superficie>
      ) : null}

      {lista.length === 0 && avisosRelevantes.length === 0 && noEvaluado.length === 0 ? (
        // El panel vacío se colapsa a una línea verde, no a una tarjeta grande
        // que ocupe el lugar de algo que sí importa.
        <Superficie className="px-3.5 py-3" style={{ borderLeftWidth: 4, borderLeftColor: COLOR_SEVERIDAD.ok }}>
          <Text className="font-sans text-meta text-ink">{mensajeVacio(vista)}</Text>
        </Superficie>
      ) : null}

      {/* Lo que NO se miró va en neutro, nunca en verde: ni «seguro» ni
          «peligroso», sin dato (regla 5). */}
      {noEvaluado.map((t) => (
        <Superficie key={t} className="mb-3.5 px-3.5 py-3" style={{ borderLeftWidth: 4, borderLeftColor: COLOR_SEVERIDAD.neutro }}>
          <Text className="font-sans text-meta leading-5 text-ink">{t}</Text>
        </Superficie>
      ))}

      {agruparHallazgos(lista).map((f) => (
        <View key={f.tipo === 'grupo' ? f.clave : f.hallazgo.clave} collapsable={false}>
          <FilaHallazgo
            fila={f}
            nombres={nombres}
            onAlternativas={(pid) =>
              router.push(`/paciente/${id}/alternativas?prescripcion=${pid}` as never)
            }
          />
        </View>
      ))}

      {avisosRelevantes.map((a) => (
        <Superficie key={a.codigo + (a.prescripcionId ?? '')} className="mb-3.5 px-3.5 py-3" style={{ borderLeftWidth: 4, borderLeftColor: COLOR_SEVERIDAD.neutro }}>
          <Text className="font-sans text-meta leading-5 text-ink">{a.detalle}</Text>
        </Superficie>
      ))}
      </ScrollView>
      {suspender.hoja}
    </View>
  );
}

/**
 * Las cuatro verificaciones, una por vez.
 *
 * Los chips de arriba eligen cuál se ve. Además llevan el conteo y el color del peor hallazgo de cada categoría, que
 * es lo que decide a cuál moverse — y esa es información que en el cockpit ya
 * está, así que repetirla acá no obliga a volver para saberlo.
 */
function PorCategoria({
  pacienteId,
  inicial,
  data,
  nombres,
  onAlternativas,
}: {
  pacienteId: string;
  inicial: CategoriaHallazgo;
  data: Cockpit;
  nombres: Map<string, string>;
  onAlternativas: (pid: string) => void;
}) {
  const col = useColores();
  const router = useRouter();
  const refresco = useRefrescar([['cockpit', pacienteId]]);
  const arranque = Math.max(0, CATEGORIA_HALLAZGO.indexOf(inicial));
  const [actual, setActual] = useState(arranque);

  return (
    <View className="flex-1 bg-paper">
      <EncabezadoApp derecha={<BotonAvatar onPress={() => router.push('/(tabs)/perfil')} />} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2 px-margen py-3"
        className="flex-none border-b border-line bg-surface"
      >
        {CATEGORIA_HALLAZGO.map((cat, i) => {
          const suyos = data.hallazgos.filter((h) => h.categoria === cat);
          const peor = suyos.reduce<RangoGravedad | null>(
            (p, h) => (p === null || h.rango < p ? h.rango : p),
            null,
          );
          const activo = i === actual;
          const color = peor !== null ? colorEspina(peor) : null;

          return (
            <Pressable
              key={cat}
              onPress={() => setActual(i)}
              accessibilityRole="tab"
              accessibilityState={{ selected: activo }}
              accessibilityLabel={`${TITULO_CATEGORIA[cat]}, ${suyos.length} hallazgos`}
              className="flex-row items-center rounded-chip border px-3 py-1.5"
              style={{
                borderColor: activo ? col.primary : col.line,
                backgroundColor: activo ? col.primaryLight : 'transparent',
                ...(color ? { borderLeftWidth: 3, borderLeftColor: color } : {}),
              }}
            >
              <Text
                className={activo ? 'text-meta font-medio' : 'font-sans text-meta'}
                style={{ color: activo ? col.primary : col.inkSuave }}
              >
                {TITULO_CATEGORIA[cat]}
              </Text>
              {suyos.length > 0 ? (
                <Text
                  className="font-mono-fuerte ml-1.5 text-eyebrow"
                  style={{ color: activo ? col.primary : col.inkSuave }}
                >
                  {suyos.length}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Una sola lista, la de la categoría elegida. Antes eran las cuatro en un
          `PagerView` deslizable, y un `ScrollView` anidado en el pager se
          rompía al abrir y cerrar un grupo: saltaba arriba de todo y la última
          fila quedaba aplastada. Sin pager no hay scroll anidado. */}
      {[CATEGORIA_HALLAZGO[actual] ?? CATEGORIA_HALLAZGO[0]!].map((cat) => {
          const suVista = { tipo: 'categoria', categoria: cat } as const;
          const lista = filtrarHallazgos(suVista, data.hallazgos);
          const avisos = filtrarAvisos(suVista, data.avisos);

          return (
            <View key={cat} className="flex-1">
              <ScrollView
                style={{ flex: 1 }}
                contentContainerClassName="px-margen pb-6 pt-3"
                removeClippedSubviews={false}
                refreshControl={
                  <ControlRefrescar refrescando={refresco.refrescando} onRefrescar={refresco.onRefrescar} />
                }
              >
                <Text className="text-fila font-fuerte text-ink">{TITULO_CATEGORIA[cat]}</Text>
                <Text className="mb-4 mt-1 font-sans text-meta leading-5 text-ink-suave">
                  {descripcionDeVista(suVista)}
                </Text>

                <AlertaCriticaHallazgos lista={lista} />

                {lista.length === 0 && avisos.length === 0 ? (
                  <Superficie className="px-3.5 py-3" style={{ borderLeftWidth: 4, borderLeftColor: COLOR_SEVERIDAD.ok }}>
                    <Text className="font-sans text-meta text-ink">{mensajeVacio(suVista)}</Text>
                  </Superficie>
                ) : null}

                {agruparHallazgos(lista).map((f) => (
                  <View key={f.tipo === 'grupo' ? f.clave : f.hallazgo.clave} collapsable={false}>
                    <FilaHallazgo fila={f} nombres={nombres} onAlternativas={onAlternativas} />
                  </View>
                ))}

                {avisos.map((a) => (
                  <Superficie key={a.codigo + (a.prescripcionId ?? '')} className="mb-3.5 px-3.5 py-3" style={{ borderLeftWidth: 4, borderLeftColor: COLOR_SEVERIDAD.neutro }}>
                    <Text className="font-sans text-meta leading-5 text-ink">{a.detalle}</Text>
                  </Superficie>
                ))}
              </ScrollView>
            </View>
          );
      })}
    </View>
  );
}

/** Solo se eleva si hay algo contraindicado en la lista que se está viendo. */
function AlertaCriticaHallazgos({ lista }: { lista: readonly Hallazgo[] }) {
  const col = useColores();
  const graves = lista.filter((h) => h.rango === 0);
  if (graves.length === 0) return null;
  const [primero, ...resto] = graves;

  return (
    <AvisoPeligro
      className="mb-4"
      titulo={primero!.titulo}
      detalle={resto.length > 0 ? `Contraindicado. Y ${resto.length} más abajo.` : 'Contraindicado.'}
    />
  );
}

/** Despacha entre una tarjeta suelta y un grupo por tipo de riesgo — es lo
 *  único que cambia entre las dos listas de arriba. */
function FilaHallazgo({
  fila,
  nombres,
  onAlternativas,
}: {
  fila: FilaAgrupada<Hallazgo>;
  nombres: Map<string, string>;
  onAlternativas: (prescripcionId: string) => void;
}) {
  if (fila.tipo === 'individual') {
    return <Tarjeta hallazgo={fila.hallazgo} nombres={nombres} onAlternativas={onAlternativas} />;
  }
  return (
    <TarjetaGrupoRiesgo grupo={fila} nombres={nombres} onAlternativas={onAlternativas} />
  );
}

/**
 * Varios hallazgos, un mismo riesgo — colapsados a una tarjeta hasta que el
 * médico la abre. Dos casos: interacciones que comparten mecanismo clínico
 * (motor §9 addendum), o condiciones/alergias donde varios fármacos alertan
 * sobre la misma condición.
 *
 * Agrupar no oculta nada: cada hallazgo de adentro es la misma `Tarjeta`
 * completa que se vería suelta, con su severidad, su texto y su acceso a
 * alternativas. Lo único que cambia es que no hay que leer las N de una para
 * darse cuenta de que es el mismo riesgo contado varias veces.
 */
function TarjetaGrupoRiesgo({
  grupo,
  nombres,
  onAlternativas,
}: {
  grupo: Extract<FilaAgrupada<Hallazgo>, { tipo: 'grupo' }>;
  nombres: Map<string, string>;
  onAlternativas: (prescripcionId: string) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const color = colorEspina(grupo.peor);

  return (
    <View className="mb-2.5">
      <Pressable
        onPress={() => setAbierto((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: abierto }}
        accessibilityLabel={`${grupo.etiqueta}, ${grupo.hallazgos.length} hallazgos`}
      >
        <Superficie elevacion={grupo.peor <= 1 ? 'media' : 'plana'} franja={colorEspina(grupo.peor)}>
          {/* Sin `flex-1`: dentro de la tarjeta (columna de alto automático) hacía
              que, al reacomodarse la lista, la fila midiera 0 de alto y se
              pisara con las vecinas. */}
          <View className="flex-row items-center justify-between gap-2 px-3.5 py-3.5">
            <View className="flex-1">
              <Text className="text-fila font-medio text-ink">{grupo.etiqueta}</Text>
              <Text className="font-sans mt-0.5 text-meta text-ink-suave">
                {grupo.hallazgos.length} hallazgos
              </Text>
            </View>
            <EtiquetaEstado rango={grupo.peor} />
            <Icono
              nombre={abierto ? 'chevronArriba' : 'chevron'}
              tamano={15}
              color={color}
            />
          </View>
        </Superficie>
      </Pressable>

      {abierto ? (
        <View className="ml-2 mt-2 gap-2.5 border-l-2 pl-2.5" style={{ borderLeftColor: color }}>
          {grupo.hallazgos.map((h) => (
            <Tarjeta key={h.clave} hallazgo={h} nombres={nombres} onAlternativas={onAlternativas} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Tarjeta({
  hallazgo,
  nombres,
  onAlternativas,
}: {
  hallazgo: Hallazgo;
  nombres: Map<string, string>;
  onAlternativas: (prescripcionId: string) => void;
}) {
  const ofreceAlternativas =
    hallazgo.categoria === 'INTERACCION' || hallazgo.categoria === 'CONDICION';

  // Los hallazgos graves y moderados se elevan; los informativos quedan planos.
  // En una lista de catorce, la profundidad ordena la lectura antes de que el
  // ojo llegue a leer los chips de severidad.
  const pesa = hallazgo.rango <= 1;

  return (
    <Superficie elevacion={pesa ? 'media' : 'plana'} franja={colorEspina(hallazgo.rango)} className="mb-3.5">
      <View className="px-3.5 py-3.5">
        <TituloConEtiqueta titulo={hallazgo.titulo} etiqueta={<EtiquetaEstado rango={hallazgo.rango} />} />

        {hallazgo.subtitulo ? (
          <Text className="font-mono mt-1 text-meta text-ink-suave">{hallazgo.subtitulo}</Text>
        ) : null}

        {hallazgo.detalle ? (
          <Text className="font-sans mt-2 text-meta leading-5 text-ink-suave">{hallazgo.detalle}</Text>
        ) : null}

        {/* «Observado»: la regla fue rechazada en la curación y el motor la muestra
            igual. Eso sí es una advertencia clínica y se queda.
            Antes también había un «Sin validar» para todo lo que seguía pendiente
            de revisión. Se sacó: el contenido proviene de las bases y fichas
            descriptas en «Metodología y fuentes», y una etiqueta de borrador en
            cada tarjeta le dice al lector —y a la revisión de Apple— que la
            aplicación no está terminada. Si el catálogo vuelve a tener contenido
            que de verdad no se revisó, hay que reponerla (ver el checklist de
            pasaje a producción). */}
        {hallazgo.mostradoPeseARechazo ? (
          <View className="mt-2.5 flex-row">
            <View className="flex-row items-center rounded-chip border border-line px-2 py-0.5">
              <View className="mr-1.5 h-1.5 w-1.5 rounded-full bg-ink-suave" />
              <Text className="font-fuerte text-eyebrow uppercase tracking-wider text-ink-suave">
                Observado
              </Text>
            </View>
          </View>
        ) : null}

        {/* Motor §8.1: una interacción ofrece alternativas para los DOS fármacos
            del par; una alerta señala uno solo. */}
        {ofreceAlternativas ? (
          <View className="mt-3 flex-row flex-wrap gap-2 border-t border-line pt-3">
            {hallazgo.prescripcionIds.map((pid) => (
              // Secundarios y no sólidos: lo que importa de esta tarjeta es la
              // severidad. Dos botones llenos de color de marca competían con
              // ella y hacían que la alerta se leyera segunda.
              <Pressable
                key={pid}
                onPress={() => onAlternativas(pid)}
                accessibilityRole="button"
                className="flex-row items-center rounded-chip border border-line bg-paper px-3 py-2"
              >
                <Text className="text-meta font-medio text-accent">
                  Alternativas a {nombres.get(pid) ?? 'este fármaco'}
                </Text>
                <Text className="ml-1.5 text-meta font-medio text-accent">›</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </Superficie>
  );
}
