import React from 'react';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { theme } from '@/theme';
import type { RootStackParamList } from '@/navigation/types';
import ClassesScreen from '@/screens/ClassesScreen';
import ClassFormScreen from '@/screens/ClassFormScreen';
import ClassDetailScreen from '@/screens/ClassDetailScreen';
import EnrollStudentScreen from '@/screens/EnrollStudentScreen';
import AttendanceModeScreen from '@/screens/AttendanceModeScreen';
import KioskScreen from '@/screens/KioskScreen';
import ClassScanScreen from '@/screens/ClassScanScreen';
import SessionResultsScreen from '@/screens/SessionResultsScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: theme.colors.bg,
    card: theme.colors.surface,
    text: theme.colors.text,
    border: theme.colors.border,
    primary: theme.colors.primary,
  },
};

export default function RootNavigator() {
  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.surface },
          headerTitleStyle: { color: theme.colors.text },
          headerTintColor: theme.colors.primary,
          contentStyle: { backgroundColor: theme.colors.bg },
        }}
      >
        <Stack.Screen name="Classes" component={ClassesScreen} options={{ title: 'AttendFace' }} />
        <Stack.Screen name="ClassForm" component={ClassFormScreen} />
        <Stack.Screen name="ClassDetail" component={ClassDetailScreen} />
        <Stack.Screen name="EnrollStudent" component={EnrollStudentScreen} />
        <Stack.Screen
          name="AttendanceMode"
          component={AttendanceModeScreen}
          options={{ title: 'Take attendance' }}
        />
        <Stack.Screen name="Kiosk" component={KioskScreen} options={{ headerShown: false }} />
        <Stack.Screen name="ClassScan" component={ClassScanScreen} />
        <Stack.Screen name="SessionResults" component={SessionResultsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
