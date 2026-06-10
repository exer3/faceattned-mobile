import React, { useCallback, useLayoutEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Card, EmptyState, Screen } from '@/components/ui';
import { countStudents, deleteClass, listClasses } from '@/db/database';
import type { RootScreenProps } from '@/navigation/types';
import { theme } from '@/theme';
import type { ClassRoom } from '@/types';

interface ClassWithCount extends ClassRoom {
  studentCount: number;
}

export default function ClassesScreen({ navigation }: RootScreenProps<'Classes'>) {
  const [classes, setClasses] = useState<ClassWithCount[]>([]);

  const load = useCallback(async () => {
    const rows = await listClasses();
    const withCounts = await Promise.all(
      rows.map(async (c) => ({ ...c, studentCount: await countStudents(c.id) })),
    );
    setClasses(withCounts);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={() => navigation.navigate('ClassForm', {})} hitSlop={12}>
          <Text style={styles.headerAdd}>+ New</Text>
        </Pressable>
      ),
    });
  }, [navigation]);

  const confirmDelete = (c: ClassRoom) => {
    Alert.alert('Delete class', `Delete "${c.name}" and all its students & sessions?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteClass(c.id);
          load();
        },
      },
    ]);
  };

  return (
    <Screen>
      <FlatList
        data={classes}
        keyExtractor={(c) => String(c.id)}
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing(1.5) }} />}
        contentContainerStyle={classes.length === 0 && styles.flexCenter}
        ListEmptyComponent={
          <EmptyState
            title="No classes yet"
            subtitle="Tap “+ New” to create your first class, then enroll students."
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => navigation.navigate('ClassDetail', { classId: item.id })}
            onLongPress={() => confirmDelete(item)}
          >
            <Card style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.meta}>
                  {item.studentCount} student{item.studentCount === 1 ? '' : 's'}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Card>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flexCenter: { flexGrow: 1, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  name: { color: theme.colors.text, fontSize: 18, fontWeight: '700' },
  meta: { color: theme.colors.textMuted, marginTop: 2 },
  chevron: { color: theme.colors.textMuted, fontSize: 28 },
  headerAdd: { color: theme.colors.primary, fontSize: 16, fontWeight: '700' },
});
