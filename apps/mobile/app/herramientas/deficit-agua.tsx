import { Stack } from 'expo-router';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { calcularDeficitAguaParaMolde, moldeDeficitAgua } from '@/dominio/molde-deficit-agua';
import { CalculadoraConPaciente } from '@/ui/calculadora-paciente';
import { EncabezadoApp } from '@/ui/encabezado-app';
import { EncabezadoHerramienta } from '@/ui/encabezado-herramienta';

export default function PantallaDeficitAgua() {
  const molde = moldeDeficitAgua();

  return (
    <View className="flex-1 bg-paper">
      <Stack.Screen options={{ headerShown: false }} />
      <EncabezadoApp />
      <EncabezadoHerramienta icono="gota" titulo="Déficit de agua libre">
        En hipernatremia.
      </EncabezadoHerramienta>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <CalculadoraConPaciente clave="deficit-agua" molde={molde} calcular={calcularDeficitAguaParaMolde} />
      </KeyboardAvoidingView>
    </View>
  );
}
