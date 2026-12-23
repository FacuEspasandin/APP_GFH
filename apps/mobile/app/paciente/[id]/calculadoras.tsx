import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';

import * as API from '@/api/endpoints';
import { esMenor, mesesCumplidos } from '@/dominio/dosis-pediatrica';
import { CALCULADORAS_DE_PACIENTE } from '@/dominio/precarga';
import { EncabezadoConTitulo } from '@/ui/encabezado-app';
import { GrupoOpciones, Opcion } from '@/ui/lista-opciones';

/** Las calculadoras que se abren con los datos de este paciente. */
export default function CalculadorasDelPaciente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: paciente } = useQuery({
    queryKey: ['paciente', id],
    queryFn: () => API.paciente(id),
    enabled: Boolean(id),
  });
  // La pediátrica sólo se ofrece a un menor; sin el dato, no se ofrece.
  const menor = paciente ? esMenor(mesesCumplidos(paciente.fechaNacimiento)) : false;

  return (
    <View className="flex-1 bg-paper">
      <EncabezadoConTitulo titulo="Calculadoras" />
      <ScrollView contentContainerClassName="px-margen pb-8 pt-4">
        <Text className="font-sans mb-3 text-meta leading-5 text-ink-suave">
          Arrancan con los datos cargados del paciente. El resultado no se guarda.
        </Text>
        <GrupoOpciones>
          {CALCULADORAS_DE_PACIENTE.map((c, i) => (
            <Opcion
              key={c.clave}
              primera={i === 0}
              icono="calculadora"
              titulo={c.titulo}
              detalle={c.detalle}
              onPress={() =>
                router.push({ pathname: c.ruta, params: { pacienteId: id } } as never)
              }
            />
          ))}
          {menor ? (
            <Opcion
              icono="capsula"
              titulo="Dosis pediátrica"
              detalle="Por peso, según la ficha del fármaco"
              onPress={() =>
                router.push({ pathname: '/herramientas/dosis-pediatrica', params: { pacienteId: id } } as never)
              }
            />
          ) : null}
        </GrupoOpciones>
      </ScrollView>
    </View>
  );
}
