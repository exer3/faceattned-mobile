import React, { useCallback, useLayoutEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { Button, Card, Screen } from '@/components/ui';
import {
  getAttendanceRecords,
  getClass,
  getSession,
  setAttendanceStatus,
} from '@/db/database';
import type { RootScreenProps } from '@/navigation/types';
import { theme } from '@/theme';
import type { AttendanceRecord } from '@/types';
import { attendanceToCsv } from '@/utils/csv';

export default function SessionResultsScreen({
  navigation,
  route,
}: RootScreenProps<'SessionResults'>) {
  const { sessionId } = route.params;
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [className, setClassName] = useState('');
  const [date, setDate] = useState('');

  const load = useCallback(async () => {
    const session = await getSession(sessionId);
    if (!session) return;
    const [recs, klass] = await Promise.all([
      getAttendanceRecords(sessionId),
      getClass(session.classId),
    ]);
    setRecords(recs);
    setClassName(klass?.name ?? '');
    setDate(session.date);
  }, [sessionId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const present = records.filter((r) => r.status === 'present').length;
  const absent = records.length - present;

  const toggle = async (r: AttendanceRecord) => {
    const next = r.status === 'present' ? 'absent' : 'present';
    await setAttendanceStatus(sessionId, r.studentId, next);
    load();
  };

  const exportCsv = useCallback(async () => {
    try {
      const csv = attendanceToCsv(records, { className, date });
      const safeName = className.replace(/[^a-z0-9]+/gi, '_') || 'class';
      const fileUri = `${FileSystem.cacheDirectory}attendance_${safeName}_${date}.csv`;
      await FileSystem.writeAsStringAsync(fileUri, csv, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: 'Export attendance',
          UTI: 'public.comma-separated-values-text',
        });
      } else {
        Alert.alert('Saved', `CSV written to:\n${fileUri}`);
      }
    } catch (err) {
      Alert.alert('Export failed', String(err));
    }
  }, [records, className, date]);

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'Results' });
  }, [navigation]);

  return (
    <Screen>
      <Card style={styles.summary}>
        <Summary label="Present" value={present} color={theme.colors.success} />
        <Summary label="Absent" value={absent} color={theme.colors.danger} />
        <Summary label="Total" value={records.length} color={theme.colors.text} />
      </Card>
      <Text style={styles.hint}>Tap a student to flip their status.</Text>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {records.map((r) => {
          const isPresent = r.status === 'present';
          return (
            <Pressable key={r.id} onPress={() => toggle(r)}>
              <Card style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{r.fullName}</Text>
                  {r.matchedAt ? (
                    <Text style={styles.matched}>
                      matched {new Date(r.matchedAt).toLocaleTimeString()}
                    </Text>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: isPresent
                        ? theme.colors.success
                        : theme.colors.danger,
                    },
                  ]}
                >
                  <Text style={styles.badgeText}>{isPresent ? 'PRESENT' : 'ABSENT'}</Text>
                </View>
              </Card>
            </Pressable>
          );
        })}
        <View style={{ height: theme.spacing(2) }} />
      </ScrollView>

      <Button title="Export CSV" onPress={exportCsv} disabled={records.length === 0} />
      <View style={{ height: theme.spacing(1) }} />
      <Button title="Done" variant="secondary" onPress={() => navigation.popToTop()} />
    </Screen>
  );
}

function Summary({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.summaryItem}>
      <Text style={[styles.summaryValue, { color }]}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', justifyContent: 'space-around' },
  summaryItem: { alignItems: 'center' },
  summaryValue: { fontSize: 28, fontWeight: '800' },
  summaryLabel: { color: theme.colors.textMuted, marginTop: 2 },
  hint: {
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginVertical: theme.spacing(1),
  },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: theme.spacing(1) },
  name: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  matched: { color: theme.colors.textMuted, fontSize: 12, marginTop: 2 },
  badge: {
    paddingHorizontal: theme.spacing(1.5),
    paddingVertical: theme.spacing(0.5),
    borderRadius: 8,
  },
  badgeText: { color: '#fff', fontWeight: '800', fontSize: 12 },
});
