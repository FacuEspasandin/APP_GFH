import { Stack } from 'expo-router';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { calcularQuemadosParaMolde, moldeQuemados } from '@/dominio/molde-quemados';
import { CalculadoraConPaciente } from '@/ui/calculadora-paciente';
import { EncabezadoApp } from '@/ui/encabezado-app';
import { EncabezadoHerramienta } from '@/ui/encabezado-herramienta';

export default function PantallaQuemados() {
  const molde = moldeQuemados();

  return (
    <View className="flex-1 bg-paper">
      <Stack.Screen options={{ headerShown: false }} />
      <EncabezadoApp />
      <EncabezadoHerramienta icono="alerta" titulo="Reposición en quemados">
        Líquidos de las primeras 24 horas.
      </EncabezadoHerramienta>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <CalculadoraConPaciente clave="quemados" molde={molde} calcular={calcularQuemadosParaMolde} />
      </KeyboardAvoidingView>
    </View>
  );
}
