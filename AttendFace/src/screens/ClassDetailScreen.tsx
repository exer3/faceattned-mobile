import React, { useCallback, useLayoutEffect, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Button, Card, Screen } from '@/components/ui';
import {
  deleteStudent,
  getClass,
  listSessions,
  listStudents,
} from '@/db/database';
import { deleteStudentPhoto } from '@/media/photoStore';
import type { RootScreenProps } from '@/navigation/types';
import { theme } from '@/theme';
import type { ClassRoom, Session, Student } from '@/types';

export default function ClassDetailScreen({
  navigation,
  route,
}: RootScreenProps<'ClassDetail'>) {
  const { classId } = route.params;
  const [klass, setKlass] = useState<ClassRoom | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);

  const load = useCallback(async () => {
    const [c, s, sess] = await Promise.all([
      getClass(classId),
      listStudents(classId),
      listSessions(classId),
    ]);
    setKlass(c);
    setStudents(s);
    setSessions(sess);
  }, [classId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      title: klass?.name ?? 'Class',
      headerRight: () => (
        <Pressable onPress={() => navigation.navigate('ClassForm', { classId })} hitSlop={12}>
          <Text style={styles.headerEdit}>Edit</Text>
        </Pressable>
      ),
    });
  }, [navigation, klass?.name, classId]);

  const confirmDeleteStudent = (s: Student) => {
    Alert.alert('Remove student', `Remove ${s.fullName} from this class?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await deleteStudent(s.id);
          deleteStudentPhoto(s.photoUri);
          load();
        },
      },
    ]);
  };

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Button
          title="Take attendance"
          onPress={() => navigation.navigate('AttendanceMode', { classId })}
          disabled={students.length === 0}
        />
        <View style={{ height: theme.spacing(1) }} />
        <Button
          title="Enroll student"
          variant="secondary"
          onPress={() => navigation.navigate('EnrollStudent', { classId })}
        />
        {students.length === 0 ? (
          <Text style={styles.hint}>Enroll at least one student to take attendance.</Text>
        ) : null}

        <Text style={styles.section}>Students ({students.length})</Text>
        {students.map((s) => (
          <Pressable key={s.id} onLongPress={() => confirmDeleteStudent(s)}>
            <Card style={styles.studentRow}>
              {s.photoUri ? (
                <Image source={{ uri: s.photoUri }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Text style={styles.avatarInitial}>{s.fullName.charAt(0)}</Text>
                </View>
              )}
              <Text style={styles.studentName}>{s.fullName}</Text>
            </Card>
          </Pressable>
        ))}

        <Text style={styles.section}>Past sessions ({sessions.length})</Text>
        {sessions.length === 0 ? (
          <Text style={styles.hint}>No sessions recorded yet.</Text>
        ) : (
          sessions.map((sess) => (
            <Pressable
              key={sess.id}
              onPress={() => navigation.navigate('SessionResults', { sessionId: sess.id })}
            >
              <Card style={styles.sessionRow}>
                <Text style={styles.sessionDate}>{sess.date}</Text>
                <Text style={styles.sessionTime}>
                  {new Date(sess.startedAt).toLocaleTimeString()}
                </Text>
              </Card>
            </Pressable>
          ))
        )}
        <View style={{ height: theme.spacing(4) }} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerEdit: { color: theme.colors.primary, fontSize: 16, fontWeight: '700' },
  hint: {
    color: theme.colors.textMuted,
    marginTop: theme.spacing(1),
    textAlign: 'center',
  },
  section: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '800',
    marginTop: theme.spacing(3),
    marginBottom: theme.spacing(1),
  },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing(1),
  },
  avatar: { width: 44, height: 44, borderRadius: 22, marginRight: theme.spacing(1.5) },
  avatarFallback: {
    backgroundColor: theme.colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: theme.colors.text, fontSize: 20, fontWeight: '700' },
  studentName: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  sessionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing(1),
  },
  sessionDate: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  sessionTime: { color: theme.colors.textMuted },
});
