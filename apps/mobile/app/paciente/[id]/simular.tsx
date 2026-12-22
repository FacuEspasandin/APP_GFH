import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { POR_PRODUCTO, useIndiceProductos } from '@/api/catalogo';
import { ErrorApi } from '@/api/cliente';
import * as API from '@/api/endpoints';
import { buscar } from '@/dominio/busqueda';
import { invalidarPaciente } from '@/dominio/cockpit';
import {
  alternarQuitado,
  BORRADOR_VACIO,
  cuerpoDeAplicacion,
  cuerpoDeSimulacion,
  editarAgregado,
  faltaPauta,
  hayCambios,
  resumenDeCambios,
  sacarAgregado,
  type Agregado,
} from '@/dominio/simulacion';
import { useAviso } from '@/ui/aviso';
import { BloqueFormulario } from '@/ui/bloque-formulario';
import { EncabezadoConTitulo } from '@/ui/encabezado-app';
import { SkeletonFormulario } from '@/ui/estados-sistema';
import { hapticaExito } from '@/ui/haptica';
import { Boton, CampoTexto, Chip, Eyebrow } from '@/ui/kit';
import { PantallaConError } from '@/ui/resultado-consulta';
import { Superficie } from '@/ui/superficie';
import { colorEspina, RANGO_ETIQUETA, VIAS_OFRECIDAS } from '@gfh/shared-types';

import type { Hallazgo, Simulacion } from '@/api/tipos';

/**
 * Probar un cambio de tratamiento antes de hacerlo.
 *
 * Nada se guarda hasta «Aplicar»: salir de la pantalla descarta. Los hallazgos
 * los calcula el servidor con el mismo motor que el cockpit.
 */
export default function SimularTratamiento() {
  const { id: pacienteId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const aviso = useAviso();

  const [borrador, setBorrador] = useState(BORRADOR_VACIO);
  const [consulta, setConsulta] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [alergia, setAlergia] = useState<{ codigo: string; mensaje: string } | null>(null);

  const cockpit = useQuery({
    queryKey: ['cockpit', pacienteId],
    queryFn: () => API.cockpit(pacienteId),
  });
  const { data: catalogo } = useIndiceProductos();

  const pedido = cuerpoDeSimulacion(borrador);
  const simulacion = useQuery({
    queryKey: ['simulacion', pacienteId, pedido],
    queryFn: () => API.simularTratamiento(pacienteId, pedido),
    enabled: hayCambios(borrador),
    // Siempre contra el paciente de ahora, nunca una respuesta guardada.
    staleTime: 0,
    gcTime: 0,
    placeholderData: keepPreviousData,
  });

  const sugerencias = useMemo(() => {
    const texto = consulta.trim();
    return texto === '' ? [] : buscar(catalogo ?? [], texto, POR_PRODUCTO, { tope: 6 });
  }, [catalogo, consulta]);

  const nombres = useMemo(
    () => new Map((cockpit.data?.prescripciones ?? []).map((p) => [p.id, p.nombre])),
    [cockpit.data],
  );

  const aplicar = useMutation({
    mutationFn: (confirmarAlergia: boolean) =>
      API.aplicarSimulacion(
        pacienteId,
        cuerpoDeAplicacion(borrador, simulacion.data?.base ?? [], confirmarAlergia),
      ),
    onSuccess: async () => {
      hapticaExito();
      await invalidarPaciente(qc, pacienteId);
      aviso.avisar('Tratamiento actualizado.');
      router.back();
    },
    onError: (e) => {
      if (e instanceof ErrorApi && e.codigo.startsWith('ALERGIA_')) {
        setAlergia({ codigo: e.codigo, mensaje: e.message });
        return;
      }
      aviso.avisar(e instanceof ErrorApi ? e.message : 'No se pudo aplicar. Probá de nuevo.', 'error');
    },
  });

  if (cockpit.error) {
    return (
      <PantallaConError
        encabezado={<EncabezadoConTitulo titulo="Simular" cierra />}
        error={cockpit.error}
        onReintentar={() => void cockpit.refetch()}
      />
    );
  }
  if (!cockpit.data) {
    return (
      <View className="flex-1 bg-paper">
        <EncabezadoConTitulo titulo="Simular" cierra />
        <SkeletonFormulario campos={4} />
      </View>
    );
  }

  /** Cualquier cambio invalida la confirmación que se estaba por dar. */
  const cambiar = (siguiente: typeof borrador) => {
    setBorrador(siguiente);
    setConfirmando(false);
    setAlergia(null);
  };

  const agregar = (p: { id: string; nombreComercial: string; principiosActivos: string[] }) => {
    const nuevo: Agregado = {
      clave: `${p.id}-${Date.now()}`,
      productoComercialId: p.id,
      nombre: p.nombreComercial,
      principiosActivos: p.principiosActivos,
      via: 'ORAL',
      dosis: '',
      frecuencia: '',
    };
    cambiar({ ...borrador, agregar: [...borrador.agregar, nuevo] });
    setConsulta('');
  };

  const bloqueado = alergia?.codigo === 'ALERGIA_BLOQUEA';
  const pideConfirmar = alergia !== null && !bloqueado;
  // Mientras llega el cálculo del último cambio no se aplica: sería otra cosa la
  // que el médico está mirando.
  const alDia = simulacion.data !== undefined && !simulacion.isPlaceholderData && !simulacion.isFetching;

  return (
    <View className="flex-1 bg-paper">
      <EncabezadoConTitulo titulo="Simular" cierra />
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerClassName="px-margen pb-8 pt-4" keyboardShouldPersistTaps="handled">
          <Text className="font-sans mb-3 text-meta leading-5 text-ink-suave">
            Probá cambios sin tocar el tratamiento. Nada se guarda hasta que toques «Aplicar».
          </Text>

          <BloqueFormulario titulo="Tratamiento actual">
            {cockpit.data.prescripciones.length === 0 ? (
              <Text className="font-sans text-meta text-ink-suave">Sin fármacos cargados.</Text>
            ) : null}
            {cockpit.data.prescripciones.map((p) => {
              const fuera = borrador.quitar.includes(p.id);
              return (
                <View key={p.id} className="flex-row items-center gap-3 border-t border-line py-2.5">
                  <View className="flex-1">
                    <Text
                      className={`text-body font-medio ${fuera ? 'text-ink-suave line-through' : 'text-ink'}`}
                    >
                      {p.nombre}
                    </Text>
                    <Text className="font-sans text-meta text-ink-suave">
                      {p.dosis} · {p.frecuencia}
                    </Text>
                  </View>
                  <Boton tamano="chico" variante="secundario" onPress={() => cambiar(alternarQuitado(borrador, p.id))}>
                    {fuera ? 'Volver' : 'Quitar'}
                  </Boton>
                </View>
              );
            })}
          </BloqueFormulario>

          <BloqueFormulario titulo="Agregar para probar">
            <CampoTexto
              value={consulta}
              onChangeText={setConsulta}
              placeholder="Buscar por marca o principio activo"
              autoCapitalize="none"
            />
            {sugerencias.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => agregar(p)}
                accessibilityRole="button"
                className="min-h-11 border-t border-line py-2.5"
              >
                <Text className="font-sans text-body text-ink">
                  {p.nombreComercial}
                  {p.dosisTexto ? ` · ${p.dosisTexto}` : ''}
                </Text>
                <Text className="font-sans text-meta text-ink-suave">{p.principiosActivos.join(' + ')}</Text>
              </Pressable>
            ))}

            {borrador.agregar.map((a) => (
              <View key={a.clave} className="mt-2 border-t border-line pt-3">
                <View className="flex-row items-center gap-3">
                  <View className="flex-1">
                    <Text className="text-body font-medio text-ink">{a.nombre}</Text>
                    <Text className="font-sans text-meta text-ink-suave">{a.principiosActivos.join(' + ')}</Text>
                  </View>
                  <Boton tamano="chico" variante="secundario" onPress={() => cambiar(sacarAgregado(borrador, a.clave))}>
                    Sacar
                  </Boton>
                </View>
                <View className="mt-2 flex-row flex-wrap gap-2">
                  {VIAS_OFRECIDAS.map((v) => (
                    <Chip key={v} texto={v} activo={a.via === v} onPress={() => cambiar(editarAgregado(borrador, a.clave, { via: v }))} />
                  ))}
                </View>
                <View className="mt-2 flex-row gap-3">
                  <View className="flex-1">
                    <CampoTexto
                      etiqueta="Dosis"
                      value={a.dosis}
                      onChangeText={(v) => cambiar(editarAgregado(borrador, a.clave, { dosis: v }))}
                      placeholder="5 mg"
                    />
                  </View>
                  <View className="flex-1">
                    <CampoTexto
                      etiqueta="Frecuencia"
                      value={a.frecuencia}
                      onChangeText={(v) => cambiar(editarAgregado(borrador, a.clave, { frecuencia: v }))}
                      placeholder="cada 12 h"
                    />
                  </View>
                </View>
              </View>
            ))}
          </BloqueFormulario>

          {!hayCambios(borrador) ? (
            <Text className="font-sans text-meta text-ink-suave">
              Quitá o agregá un fármaco para ver qué cambia.
            </Text>
          ) : simulacion.error ? (
            <Superficie elevacion="plana" className="mb-3.5 px-3.5 py-3">
              <Text className="font-sans text-meta leading-5 text-ink">
                {simulacion.error instanceof Error ? simulacion.error.message : 'No se pudo calcular.'}
              </Text>
              <View className="mt-3">
                <Boton tamano="chico" variante="secundario" onPress={() => void simulacion.refetch()}>
                  Reintentar
                </Boton>
              </View>
            </Superficie>
          ) : !simulacion.data ? (
            <SkeletonFormulario campos={2} />
          ) : (
            <Resultado r={simulacion.data} />
          )}

          {hayCambios(borrador) ? (
            <View className="mt-4">
              {alergia ? (
                <Superficie elevacion="plana" className="mb-3.5 px-3.5 py-3">
                  <Text className="text-body font-fuerte text-ink">
                    {bloqueado ? 'No se puede prescribir' : 'Alergia relacionada'}
                  </Text>
                  <Text className="font-sans mt-1 text-meta leading-5 text-ink-suave">{alergia.mensaje}</Text>
                </Superficie>
              ) : null}

              {confirmando ? (
                <Superficie elevacion="plana" className="mb-3.5 px-3.5 py-3">
                  <Text className="text-meta font-fuerte text-ink">Se va a cambiar el tratamiento</Text>
                  {resumenDeCambios(borrador, nombres).map((linea) => (
                    <Text key={linea} className="font-sans mt-1 text-meta leading-5 text-ink-suave">
                      {linea}
                    </Text>
                  ))}
                  <View className="mt-3 gap-2">
                    <Boton
                      onPress={() => aplicar.mutate(pideConfirmar)}
                      cargando={aplicar.isPending}
                      deshabilitado={bloqueado}
                    >
                      {pideConfirmar ? 'Confirmar con la alergia' : 'Confirmar'}
                    </Boton>
                    <Boton variante="secundario" onPress={() => setConfirmando(false)}>
                      Cancelar
                    </Boton>
                  </View>
                </Superficie>
              ) : (
                <>
                  {faltaPauta(borrador) ? (
                    <Text className="font-sans mb-2 text-meta leading-5 text-ink-suave">
                      Para aplicar, completá dosis y frecuencia de lo que agregaste.
                    </Text>
                  ) : null}
                  <Boton onPress={() => setConfirmando(true)} deshabilitado={!alDia || faltaPauta(borrador)}>
                    Aplicar al tratamiento
                  </Boton>
                  <View className="mt-2">
                    <Boton variante="secundario" onPress={() => cambiar(BORRADOR_VACIO)}>
                      Descartar cambios
                    </Boton>
                  </View>
                </>
              )}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Resultado({ r }: { r: Simulacion }) {
  const [verSiguen, setVerSiguen] = useState(false);
  return (
    <View>
      <Eyebrow>Aparecen · {r.aparecen.length}</Eyebrow>
      <Lista hallazgos={r.aparecen} vacia="No aparece ningún hallazgo nuevo." />
      <Eyebrow>Desaparecen · {r.desaparecen.length}</Eyebrow>
      <Lista hallazgos={r.desaparecen} vacia="No desaparece ningún hallazgo." />
      <Eyebrow>Siguen · {r.siguen.length}</Eyebrow>
      {verSiguen ? (
        <Lista hallazgos={r.siguen} vacia="No queda ningún hallazgo." />
      ) : r.siguen.length > 0 ? (
        <View className="mb-3.5">
          <Boton tamano="chico" variante="secundario" onPress={() => setVerSiguen(true)}>
            Ver los que siguen
          </Boton>
        </View>
      ) : null}
      {r.avisos.map((a) => (
        <Text key={`${a.codigo}-${a.detalle}`} className="font-sans mb-1.5 text-meta leading-5 text-ink-suave">
          {a.detalle}
        </Text>
      ))}
    </View>
  );
}

function Lista({ hallazgos, vacia }: { hallazgos: Hallazgo[]; vacia: string }) {
  if (hallazgos.length === 0) {
    return <Text className="font-sans mb-3.5 text-meta text-ink-suave">{vacia}</Text>;
  }
  return (
    <>
      {hallazgos.map((h) => (
        <Superficie key={h.clave} elevacion="plana" franja={colorEspina(h.rango)} className="mb-2.5 py-3 pl-4 pr-3">
          <Text className="text-body font-medio text-ink">{h.titulo}</Text>
          {h.subtitulo ? <Text className="font-sans text-meta text-ink-suave">{h.subtitulo}</Text> : null}
          <Text className="text-eyebrow font-fuerte uppercase tracking-wider text-ink-suave">
            {RANGO_ETIQUETA[h.rango]}
          </Text>
          <Text className="font-sans mt-1 text-meta leading-5 text-ink-suave">{h.detalle}</Text>
        </Superficie>
      ))}
    </>
  );
}
