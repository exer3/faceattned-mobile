import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Classes: undefined;
  ClassForm: { classId?: number };
  ClassDetail: { classId: number };
  EnrollStudent: { classId: number };
  AttendanceMode: { classId: number };
  Kiosk: { classId: number; sessionId: number };
  ClassScan: { classId: number; sessionId: number };
  SessionResults: { sessionId: number };
};

export type RootScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
