import { Text, View } from 'react-native';

import { TEMAS_MENCION, TITULO_TEMA } from '@gfh/shared-types';

import type { Ficha } from '@/api/ficha';
import { Eyebrow } from '@/ui/kit';
import { Superficie } from '@/ui/superficie';

/**
 * «Alcohol» y «Controles»: las frases de la monografía que hablan de cada tema.
 *
 * Sin color de severidad y sin resumen propio: son las palabras de la ficha.
 * Un tema sin frases no dibuja nada — un bloque vacío se leería como «no hay
 * problema con el alcohol» (regla 5).
 */
export function Menciones({
  menciones,
  combinado,
}: {
  menciones: Ficha['menciones'];
  /** Con dos principios activos, cada frase dice de cuál habla. */
  combinado: boolean;
}) {
  const bloques = TEMAS_MENCION.map((tema) => ({
    tema,
    filas: (menciones ?? []).flatMap((m) =>
      m[tema].map((x) => ({ ...x, principioActivo: m.principioActivo })),
    ),
  })).filter((b) => b.filas.length > 0);

  if (bloques.length === 0) return null;

  return (
    <View className="mb-4">
      {bloques.map(({ tema, filas }) => (
        <View key={tema} className="mb-2">
          <Eyebrow>{TITULO_TEMA[tema]}</Eyebrow>
          <Superficie elevacion="plana">
            {filas.map((f, i) => (
              <View key={i} className={`px-3.5 py-3 ${i > 0 ? 'border-t border-line' : ''}`}>
                <Text className="text-eyebrow font-medio text-ink-suave">
                  {combinado ? `${f.principioActivo} · ${f.titulo}` : f.titulo}
                </Text>
                <Text className="font-sans mt-1 text-body leading-6 text-ink">{f.frase}</Text>
              </View>
            ))}
          </Superficie>
        </View>
      ))}
      <Text className="font-sans text-meta leading-5 text-ink-suave">
        Frases textuales de la monografía, elegidas por palabras clave. Puede haber otras escritas de
        otra forma: revisá la ficha técnica.
      </Text>
    </View>
  );
}
