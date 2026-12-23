import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { calcularDosisPediatrica, mostrarFranja, type FilaDosisPediatrica } from '@gfh/shared-types';

import * as API from '@/api/endpoints';
import {
  datosDelNino,
  esMenor,
  etiquetaFila,
  filtrarFarmacos,
  mesesCumplidos,
} from '@/dominio/dosis-pediatrica';
import { EncabezadoConTitulo } from '@/ui/encabezado-app';
import { AvisoNeutro, CampoTexto, Chip, Estado, Eyebrow } from '@/ui/kit';
import { ResultadoConsulta } from '@/ui/resultado-consulta';
import { Superficie } from '@/ui/superficie';

/**
 * Dosis pediátrica por peso, con lo que informa la ficha y nada más.
 *
 * Se muestra la cuenta entera y la frase de la que salió, para que se pueda
 * controlar antes de usarla. No convierte a mililitros: el catálogo no tiene la
 * concentración como dato. No guarda nada.
 */
export default function DosisPediatrica() {
  const { pacienteId } = useLocalSearchParams<{ pacienteId?: string }>();
  const [busqueda, setBusqueda] = useState('');
  const [farmacoId, setFarmacoId] = useState<string | null>(null);
  const [filaId, setFilaId] = useState<string | null>(null);
  const [peso, setPeso] = useState('');
  const [anios, setAnios] = useState('');
  const [meses, setMeses] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dosis-pediatrica'],
    queryFn: API.dosisPediatrica,
  });

  // Desde el paciente: arranca con su peso y su edad, y se pueden corregir.
  const { data: delPaciente } = useQuery({
    queryKey: ['paciente-pediatrico', pacienteId],
    queryFn: async () => {
      const [paciente, cockpit] = await Promise.all([
        API.paciente(pacienteId!),
        API.cockpit(pacienteId!),
      ]);
      return { edadMeses: mesesCumplidos(paciente.fechaNacimiento), pesoKg: cockpit.paciente.pesoKg };
    },
    enabled: Boolean(pacienteId),
  });

  useEffect(() => {
    if (!delPaciente) return;
    setAnios(String(Math.floor(delPaciente.edadMeses / 12)));
    setMeses(String(delPaciente.edadMeses % 12));
    if (delPaciente.pesoKg !== null) setPeso(String(delPaciente.pesoKg).replace('.', ','));
  }, [delPaciente]);

  const farmacos = filtrarFarmacos(data?.farmacos ?? [], busqueda);
  const elegido = data?.farmacos.find((f) => f.principioActivoId === farmacoId) ?? null;
  const fila =
    elegido?.filas.find((f) => f.id === filaId) ??
    (elegido?.filas.length === 1 ? elegido.filas[0]! : null);
  const nino = datosDelNino(peso, anios, meses);

  return (
    <View className="flex-1 bg-paper">
      <EncabezadoConTitulo titulo="Dosis pediátrica" />
      <ScrollView contentContainerClassName="px-margen pb-8 pt-4" keyboardShouldPersistTaps="handled">
        <ResultadoConsulta cargando={isLoading} error={error} onReintentar={() => void refetch()}>
          {data && !data.disponible ? (
            <Estado titulo="No disponible" detalle="Esta calculadora está apagada por ahora." />
          ) : null}

          {data?.disponible ? (
            <>
              <Eyebrow>Fármaco</Eyebrow>
              <CampoTexto
                value={busqueda}
                onChangeText={setBusqueda}
                placeholder="Buscar por principio activo"
                autoCorrect={false}
              />
              <View className="mb-4 mt-2.5 flex-row flex-wrap gap-2">
                {farmacos.map((f) => (
                  <Chip
                    key={f.principioActivoId}
                    texto={f.nombre}
                    activo={f.principioActivoId === farmacoId}
                    onPress={() => {
                      setFarmacoId(f.principioActivoId);
                      setFilaId(null);
                    }}
                  />
                ))}
              </View>
              <Text className="font-sans mb-4 text-meta leading-5 text-ink-suave">
                {farmacos.length === 0
                  ? 'Ningún fármaco con dosis pediátrica cargada coincide.'
                  : 'Sólo aparecen los fármacos cuya ficha informa dosis pediátrica.'}
              </Text>

              {elegido && elegido.filas.length > 1 ? (
                <>
                  <Eyebrow>Indicación</Eyebrow>
                  <View className="mb-4 flex-row flex-wrap gap-2">
                    {elegido.filas.map((f) => (
                      <Chip
                        key={f.id}
                        texto={etiquetaFila(f)}
                        activo={f.id === filaId}
                        onPress={() => setFilaId(f.id)}
                      />
                    ))}
                  </View>
                </>
              ) : null}

              <Eyebrow>Paciente</Eyebrow>
              <Superficie elevacion="media" className="mb-4 p-4">
                <CampoTexto etiqueta="Peso (kg)" value={peso} onChangeText={setPeso} placeholder="18,5" keyboardType="decimal-pad" />
                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <CampoTexto etiqueta="Edad (años)" value={anios} onChangeText={setAnios} placeholder="5" keyboardType="decimal-pad" />
                  </View>
                  <View className="flex-1">
                    <CampoTexto etiqueta="y meses" value={meses} onChangeText={setMeses} placeholder="0" keyboardType="decimal-pad" />
                  </View>
                </View>
                {delPaciente && !esMenor(delPaciente.edadMeses) ? (
                  <Text className="font-sans text-meta text-ink-suave">El paciente es adulto.</Text>
                ) : null}
              </Superficie>

              {fila && nino ? <Resultado fila={fila} nino={nino} /> : null}
              {!fila || !nino ? (
                <AvisoNeutro>Elegí el fármaco y cargá peso y edad.</AvisoNeutro>
              ) : null}
            </>
          ) : null}
        </ResultadoConsulta>
      </ScrollView>
    </View>
  );
}

function Resultado({
  fila,
  nino,
}: {
  fila: FilaDosisPediatrica;
  nino: { pesoKg: number; edadMeses: number };
}) {
  const r = calcularDosisPediatrica(fila, nino);

  return (
    <Superficie elevacion="media" className="mb-4 p-4">
      {r.estado === 'FUERA_DE_RANGO' ? (
        <>
          <Text className="text-fila font-fuerte text-ink">Sin resultado</Text>
          <Text className="font-sans mt-1 text-meta leading-5 text-ink-suave">{r.motivo}</Text>
        </>
      ) : (
        <>
          {r.porToma ? (
            <Cifra titulo={`Por toma${r.cadaHoras ? `, ${r.cadaHoras}` : ''}`} valor={mostrarFranja(r.porToma)} />
          ) : null}
          {r.porDia ? <Cifra titulo="Por día" valor={mostrarFranja(r.porDia)} /> : null}
          {r.cuenta.map((linea) => (
            <Text key={linea} className="font-mono mt-1 text-meta leading-5 text-ink">
              {linea}
            </Text>
          ))}
          {!r.porToma ? <Nota texto="La ficha no informa el intervalo entre tomas." /> : null}
          {r.topeDiaMg !== null ? <Nota texto={`Máximo: ${r.topeDiaMg} mg por día.`} /> : null}
          {r.topeDosisMg !== null ? <Nota texto={`Máximo: ${r.topeDosisMg} mg por toma.`} /> : null}
          {r.sinMaximo ? (
            <AvisoNeutro>La ficha no informa dosis máxima: verificala antes de indicar.</AvisoNeutro>
          ) : null}
        </>
      )}

      <View className="mt-3 border-t border-line pt-3">
        <Text className="text-eyebrow font-medio text-ink-suave">Ficha técnica</Text>
        <Text className="font-sans mt-1 text-meta leading-5 text-ink">{fila.frase}</Text>
        {fila.dePrueba ? <Nota texto="Datos de prueba, sin revisión farmacéutica." /> : null}
      </View>
    </Superficie>
  );
}

function Cifra({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <View className="mb-2">
      <Text className="text-meta text-ink-suave">{titulo}</Text>
      <Text className="font-mono-fuerte text-titular text-ink">{valor}</Text>
    </View>
  );
}

function Nota({ texto }: { texto: string }) {
  return <Text className="font-sans mt-2 text-meta leading-5 text-ink-suave">{texto}</Text>;
}
