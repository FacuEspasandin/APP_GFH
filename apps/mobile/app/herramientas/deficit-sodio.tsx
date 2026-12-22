import { Stack } from 'expo-router';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { calcularDeficitSodioParaMolde, moldeDeficitSodio } from '@/dominio/molde-deficit-sodio';
import { CalculadoraConPaciente } from '@/ui/calculadora-paciente';
import { EncabezadoApp } from '@/ui/encabezado-app';
import { EncabezadoHerramienta } from '@/ui/encabezado-herramienta';

export default function PantallaDeficitSodio() {
  const molde = moldeDeficitSodio();

  return (
    <View className="flex-1 bg-paper">
      <Stack.Screen options={{ headerShown: false }} />
      <EncabezadoApp />
      <EncabezadoHerramienta icono="gota" titulo="Déficit de sodio">
        En hiponatremia.
      </EncabezadoHerramienta>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <CalculadoraConPaciente clave="deficit-sodio" molde={molde} calcular={calcularDeficitSodioParaMolde} />
      </KeyboardAvoidingView>
    </View>
  );
}
