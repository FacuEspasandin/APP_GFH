import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { Text, View } from 'react-native';

import * as API from '@/api/endpoints';
import { invalidarPaciente } from '@/dominio/cockpit';
import {
  avisoDeClcrManual,
  cambiosRespectoDelPaciente,
  precargar,
  type Cambio,
  type CalculadoraDePaciente,
  type Cambios,
  type DatosDelPaciente,
} from '@/dominio/precarga';
import { Calculadora } from '@/ui/calculadora';
import { SkeletonFormulario } from '@/ui/estados-sistema';
import { fechaLarga } from '@/ui/fecha';
import { hapticaExito } from '@/ui/haptica';
import { Boton } from '@/ui/kit';
import { PantallaConError } from '@/ui/resultado-consulta';
import { Superficie } from '@/ui/superficie';
import type { Borrador, Unidades } from '@gfh/shared-types';

type PropsCalculadora = ComponentProps<typeof Calculadora>;

/**
 * La misma calculadora, con o sin paciente.
 *
 * Sin `pacienteId` en la ruta es exactamente la herramienta suelta. Con él,
 * arranca con los datos del paciente. Por la ruta viaja sólo el id: los datos
 * clínicos no van en una URL.
 */
export function CalculadoraConPaciente({
  clave,
  ...props
}: PropsCalculadora & { clave: CalculadoraDePaciente }) {
  const { pacienteId } = useLocalSearchParams<{ pacienteId?: string }>();
  if (!pacienteId) return <Calculadora {...props} />;
  return <ConDatos clave={clave} pacienteId={pacienteId} {...props} />;
}

function ConDatos({
  clave,
  pacienteId,
  onCambio,
  ...props
}: PropsCalculadora & { clave: CalculadoraDePaciente; pacienteId: string }) {
  const cockpit = useQuery({ queryKey: ['cockpit', pacienteId], queryFn: () => API.cockpit(pacienteId) });
  const condiciones = useQuery({
    queryKey: ['condiciones-alergias', pacienteId],
    queryFn: () => API.condicionesYAlergias(pacienteId),
  });
  const hepatico = useQuery({
    queryKey: ['paciente', pacienteId],
    queryFn: () => API.pacienteHepatico(pacienteId),
    enabled: clave === 'child-pugh',
  });

  const error = cockpit.error ?? condiciones.error ?? hepatico.error;
  if (error) {
    return (
      <PantallaConError
        encabezado={null}
        error={error}
        onReintentar={() => {
          void cockpit.refetch();
          void condiciones.refetch();
          if (clave === 'child-pugh') void hepatico.refetch();
        }}
      />
    );
  }
  if (!cockpit.data || !condiciones.data || (clave === 'child-pugh' && !hepatico.data)) {
    return <SkeletonFormulario campos={3} />;
  }

  return (
    <Precargada
      clave={clave}
      pacienteId={pacienteId}
      datos={{
        paciente: cockpit.data.paciente,
        condiciones: condiciones.data.condiciones,
        hepatico: hepatico.data,
      }}
      onCambio={onCambio}
      {...props}
    />
  );
}

function Precargada({
  clave,
  pacienteId,
  datos,
  onCambio,
  ...props
}: PropsCalculadora & { clave: CalculadoraDePaciente; pacienteId: string; datos: DatosDelPaciente }) {
  // La foto de arranque se toma una vez: si después se actualiza el paciente,
  // lo escrito en pantalla no se pisa.
  const [inicio] = useState(() => precargar(clave, datos));
  const [escrito, setEscrito] = useState<{ borrador: Borrador; unidades: Unidades }>({
    borrador: inicio.borrador,
    unidades: {},
  });

  // La pantalla que envuelve (el grado KDIGO del Clcr) se entera también de lo
  // precargado, no sólo de lo que se toque.
  useEffect(() => {
    onCambio?.(inicio.borrador, {});
  }, []);

  const p = datos.paciente;
  // El aviso de arriba se recalcula: lo que se cargó con «Actualizar» deja de faltar.
  const vigente = precargar(clave, datos);
  const conCreatinina = clave === 'clcr' && p.creatininaMgDl !== null && p.clcrMedidoAt !== null;

  return (
    <Calculadora
      {...props}
      inicial={inicio.borrador}
      onCambio={(borrador, unidades) => {
        setEscrito({ borrador, unidades });
        onCambio?.(borrador, unidades);
      }}
      pie="El resultado no se guarda."
      antes={
        <Superficie elevacion="plana" className="mb-3.5 bg-primary-light px-3.5 py-3">
          <Text className="text-meta font-fuerte text-ink">
            Datos de {p.nombre} {p.apellido} · {p.edadAnios} años
          </Text>
          {conCreatinina ? (
            <Text className="font-sans mt-1 text-meta leading-5 text-ink-suave">
              Creatinina registrada el {fechaLarga(p.clcrMedidoAt!)}.
            </Text>
          ) : null}
          {vigente.faltan.length > 0 ? (
            <Text className="font-sans mt-1 text-meta leading-5 text-ink-suave">
              Sin cargar: {vigente.faltan.join(', ')}.
            </Text>
          ) : null}
          {vigente.avisos.map((a) => (
            <Text key={a} className="font-sans mt-1 text-meta leading-5 text-ink-suave">
              {a}
            </Text>
          ))}
        </Superficie>
      }
      trasResultado={
        <ActualizarPaciente
          pacienteId={pacienteId}
          datos={datos}
          {...cambiosRespectoDelPaciente(clave, datos, escrito.borrador, escrito.unidades)}
        />
      }
    />
  );
}

async function aplicar(pacienteId: string, cambios: readonly Cambio[]): Promise<void> {
  // Los datos simples van juntos en un solo pedido, así el Clcr se recalcula
  // una vez y el historial registra una edición.
  const juntos: Record<string, unknown> = {};
  for (const { accion } of cambios) {
    if (accion.tipo === 'datos') Object.assign(juntos, accion.datos);
  }
  if (Object.keys(juntos).length > 0) await API.actualizarPaciente(pacienteId, juntos);

  for (const { accion } of cambios) {
    if (accion.tipo === 'hepatico') await API.guardarDatosHepaticos(pacienteId, accion.datos);
    if (accion.tipo === 'quitar-condicion') await API.quitarCondicion(pacienteId, accion.condicionId);
    if (accion.tipo === 'agregar-condicion') {
      const condicion = (await API.condiciones()).find((c) => c.codigo === accion.codigo);
      if (!condicion) throw new Error('No se encontró la condición en el catálogo.');
      await API.agregarCondicion(pacienteId, { condicionClinicaId: condicion.id });
    }
  }
}

/** Lo que se cambió respecto del paciente. Si no se toca el botón, queda como estaba. */
function ActualizarPaciente({
  pacienteId,
  datos,
  cambios,
  notas,
}: Cambios & { pacienteId: string; datos: DatosDelPaciente }) {
  const qc = useQueryClient();
  const guardar = useMutation({
    mutationFn: () => aplicar(pacienteId, cambios),
    onSuccess: () => hapticaExito(),
    // También si falló: con varios pedidos, alguno pudo haber entrado.
    onSettled: () => invalidarPaciente(qc, pacienteId),
  });

  if (cambios.length === 0 && notas.length === 0) return null;
  const clcrManual = avisoDeClcrManual(datos.paciente, cambios);

  return (
    <Superficie elevacion="plana" className="mb-3.5 px-3.5 py-3">
      {cambios.length > 0 ? (
        <>
          <Text className="text-meta font-fuerte text-ink">Cambiaste datos del paciente</Text>
          {cambios.map((c) => (
            <Text key={c.clave} className="font-sans mt-1 text-meta leading-5 text-ink-suave">
              {c.rotulo}: {c.antes} → {c.despues}
            </Text>
          ))}
        </>
      ) : null}
      {[...notas, ...(clcrManual ? [clcrManual] : [])].map((n) => (
        <Text key={n} className="font-sans mt-1 text-meta leading-5 text-ink-suave">
          {n}
        </Text>
      ))}
      {guardar.error ? (
        <Text className="font-sans mt-2 text-meta leading-5 text-peligro-ink">
          {guardar.error instanceof Error ? guardar.error.message : 'No se pudo actualizar.'}
        </Text>
      ) : null}
      {cambios.length > 0 ? (
        <View className="mt-3">
          <Boton
            variante="secundario"
            onPress={() => guardar.mutate()}
            cargando={guardar.isPending}
          >
            Actualizar el paciente
          </Boton>
        </View>
      ) : null}
    </Superficie>
  );
}
