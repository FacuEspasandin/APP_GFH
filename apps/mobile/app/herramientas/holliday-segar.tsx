import { Stack } from 'expo-router';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { calcularHollidaySegarParaMolde, moldeHollidaySegar } from '@/dominio/molde-holliday-segar';
import { CalculadoraConPaciente } from '@/ui/calculadora-paciente';
import { EncabezadoApp } from '@/ui/encabezado-app';
import { EncabezadoHerramienta } from '@/ui/encabezado-herramienta';

export default function PantallaHollidaySegar() {
  const molde = moldeHollidaySegar();

  return (
    <View className="flex-1 bg-paper">
      <Stack.Screen options={{ headerShown: false }} />
      <EncabezadoApp />
      <EncabezadoHerramienta icono="calculadora" titulo="Mantenimiento">
        Holliday-Segar, según el peso.
      </EncabezadoHerramienta>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <CalculadoraConPaciente clave="holliday-segar" molde={molde} calcular={calcularHollidaySegarParaMolde} />
      </KeyboardAvoidingView>
    </View>
  );
}
