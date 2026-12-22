import { Stack } from 'expo-router';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { calcularDosisInfusionParaMolde, moldeDosisInfusion } from '@/dominio/molde-dosis-infusion';
import { CalculadoraConPaciente } from '@/ui/calculadora-paciente';
import { EncabezadoApp } from '@/ui/encabezado-app';
import { EncabezadoHerramienta } from '@/ui/encabezado-herramienta';

export default function PantallaDosisInfusion() {
  const molde = moldeDosisInfusion();

  return (
    <View className="flex-1 bg-paper">
      <Stack.Screen options={{ headerShown: false }} />
      <EncabezadoApp />
      <EncabezadoHerramienta icono="calculadora" titulo="Dosis en infusión">
        De mcg/kg/min a mL/h.
      </EncabezadoHerramienta>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <CalculadoraConPaciente clave="dosis-infusion" molde={molde} calcular={calcularDosisInfusionParaMolde} />
      </KeyboardAvoidingView>
    </View>
  );
}
