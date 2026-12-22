import { Stack } from 'expo-router';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { calcularCkdEpiParaMolde, moldeCkdEpi } from '@/dominio/molde-ckd-epi';
import { CalculadoraConPaciente } from '@/ui/calculadora-paciente';
import { EncabezadoApp } from '@/ui/encabezado-app';
import { EncabezadoHerramienta } from '@/ui/encabezado-herramienta';

export default function PantallaCkdEpi() {
  const molde = moldeCkdEpi();

  return (
    <View className="flex-1 bg-paper">
      <Stack.Screen options={{ headerShown: false }} />
      <EncabezadoApp />
      <EncabezadoHerramienta icono="gota" titulo="Filtrado glomerular">
        CKD-EPI 2021 — no cruza el catálogo.
      </EncabezadoHerramienta>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <CalculadoraConPaciente clave="ckd-epi" molde={molde} calcular={calcularCkdEpiParaMolde} />
      </KeyboardAvoidingView>
    </View>
  );
}
