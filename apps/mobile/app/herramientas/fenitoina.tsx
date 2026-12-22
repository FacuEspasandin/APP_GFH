import { Stack } from 'expo-router';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { calcularFenitoinaParaMolde, moldeFenitoina } from '@/dominio/molde-fenitoina';
import { Calculadora } from '@/ui/calculadora';
import { EncabezadoApp } from '@/ui/encabezado-app';
import { EncabezadoHerramienta } from '@/ui/encabezado-herramienta';

export default function PantallaFenitoina() {
  const molde = moldeFenitoina();

  return (
    <View className="flex-1 bg-paper">
      <Stack.Screen options={{ headerShown: false }} />
      <EncabezadoApp />
      <EncabezadoHerramienta icono="calculadora" titulo="Fenitoína corregida">
        Sheiner-Tozer, según albúmina.
      </EncabezadoHerramienta>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Calculadora molde={molde} calcular={calcularFenitoinaParaMolde} />
      </KeyboardAvoidingView>
    </View>
  );
}
