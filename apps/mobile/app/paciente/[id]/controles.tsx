import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';

import { TITULO_CONTROL } from '@gfh/shared-types';

import * as API from '@/api/endpoints';
import { hayDatosDePrueba, motivoSinDato } from '@/dominio/controles';
import { EncabezadoConTitulo } from '@/ui/encabezado-app';
import { Estado, Eyebrow } from '@/ui/kit';
import { ResultadoConsulta } from '@/ui/resultado-consulta';
import { Superficie } from '@/ui/superficie';

/**
 * Qué controlar en este paciente, agrupado por control.
 *
 * No se registran resultados ni se dice si algo está vencido: es lo que piden
 * las fichas de lo que toma, con la frase de la que salió. Lo que no tiene dato
 * se lista aparte, para que no se lea como «no necesita controles» (regla 5).
 */
export default function ControlesDelPaciente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['controles', id],
    queryFn: () => API.controles(id),
    enabled: Boolean(id),
  });

  return (
    <View className="flex-1 bg-paper">
      <EncabezadoConTitulo titulo="Controles" />
      <ScrollView contentContainerClassName="px-margen pb-8 pt-4">
        <ResultadoConsulta cargando={isLoading} error={error} onReintentar={() => void refetch()}>
          {data && !data.disponible ? (
            <Estado titulo="No disponible" detalle="La lista de controles está apagada por ahora." />
          ) : null}

          {data?.disponible ? (
            <>
              {hayDatosDePrueba(data) ? (
                <Text className="font-sans mb-3 text-meta leading-5 text-ink-suave">
                  Datos de prueba, sin revisión farmacéutica.
                </Text>
              ) : null}

              {data.controles.length === 0 && data.sinDato.length === 0 ? (
                <Estado
                  titulo="Sin medicación cargada"
                  detalle="Los controles salen del tratamiento activo."
                />
              ) : null}

              {data.controles.map((g) => (
                <View key={g.control} className="mb-4">
                  <Eyebrow>{TITULO_CONTROL[g.control]}</Eyebrow>
                  <Superficie elevacion="plana">
                    {g.farmacos.map((f, i) => (
                      <View
                        key={`${f.prescripcionId}-${f.principioActivo}`}
                        className={`px-3.5 py-3 ${i > 0 ? 'border-t border-line' : ''}`}
                      >
                        <Text className="text-body font-medio text-ink">{f.nombre}</Text>
                        {f.frecuencia ? (
                          <Text className="mt-0.5 text-meta font-medio text-primary">
                            {f.frecuencia}
                          </Text>
                        ) : null}
                        <Text className="font-sans mt-1 text-meta leading-5 text-ink-suave">
                          {f.frase}
                        </Text>
                      </View>
                    ))}
                  </Superficie>
                </View>
              ))}

              {data.sinDato.length > 0 ? (
                <View className="mb-4">
                  <Eyebrow>Sin dato en la ficha</Eyebrow>
                  <Superficie elevacion="plana">
                    {data.sinDato.map((s, i) => (
                      <View
                        key={`${s.prescripcionId}-${s.nombre}`}
                        className={`px-3.5 py-3 ${i > 0 ? 'border-t border-line' : ''}`}
                      >
                        <Text className="text-body text-ink">{s.nombre}</Text>
                        <Text className="font-sans mt-0.5 text-meta text-ink-suave">
                          {motivoSinDato(s.motivo)}
                        </Text>
                      </View>
                    ))}
                  </Superficie>
                </View>
              ) : null}
            </>
          ) : null}
        </ResultadoConsulta>
      </ScrollView>
    </View>
  );
}
