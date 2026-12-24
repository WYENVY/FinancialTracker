import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { collection, collectionGroup, deleteDoc, doc, getFirestore, onSnapshot, writeBatch } from 'firebase/firestore';
import { auth } from '../fireconfig';
import Chatbot from '@/components/Chatbot';

type Category = { id: string; name: string };
type Budget = { id: string; categoryId: string; categoryName: string; limit: number };

const PRESET_CATEGORIES: Category[] = [
  { id: 'Food', name: 'Food' },
  { id: 'Transport', name: 'Transport' },
  { id: 'Entertainment', name: 'Entertainment' },
  { id: 'Groceries', name: 'Groceries' },
  { id: 'Rent', name: 'Rent' },
  { id: 'Gifts', name: 'Gifts' },
];

const monthKeyFor = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const Budgets: React.FC = () => {
  const user = auth.currentUser;
  const db = getFirestore();
  const monthKey = monthKeyFor(new Date());
  const monthLabel = new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const [categories, setCategories] = useState<Category[]>(PRESET_CATEGORIES);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [spentByCategory, setSpentByCategory] = useState<Record<string, number>>({});
  const [modalVisible, setModalVisible] = useState(false);
  const [assistantVisible, setAssistantVisible] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [limitText, setLimitText] = useState('');
  const [editingBudgetId, setEditingBudgetId] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!user) return;
    const unsubscribeCategories = onSnapshot(
      collection(db, 'usernames', user.uid, 'categories'),
      (snapshot) => {
        const custom = snapshot.docs
          .map((categoryDoc) => ({ id: categoryDoc.id, name: String(categoryDoc.data().name || categoryDoc.id) }))
          .filter((category) =>
            !['Income', 'Goals'].includes(category.name) &&
            !PRESET_CATEGORIES.some((preset) => preset.name === category.name)
          );
        const byId = new Map([...PRESET_CATEGORIES, ...custom].map((category) => [category.id, category]));
        setCategories(Array.from(byId.values()));
      },
      (error) => {
        console.error('Could not load budget categories:', error);
        setLoadError('Could not load categories. Check your connection and try again.');
      }
    );

    const unsubscribeBudgets = onSnapshot(
      collection(db, 'usernames', user.uid, 'budgets'),
      (snapshot) => {
        setBudgets(snapshot.docs
          .map((budgetDoc) => ({ id: budgetDoc.id, ...budgetDoc.data() } as Budget & { month?: string }))
          .filter((budget) => budget.month === monthKey)
          .map(({ id, categoryId, categoryName, limit }) => ({ id, categoryId, categoryName, limit })));
      },
      (error) => {
        console.error('Could not load budgets:', error);
        setLoadError('Could not load budgets. Check your connection and try again.');
      }
    );

    const unsubscribeExpenses = onSnapshot(
      collectionGroup(db, 'expenses'),
      (snapshot) => {
        const totals: Record<string, number> = {};
        snapshot.forEach((expenseDoc) => {
          const parts = expenseDoc.ref.path.split('/');
          if (parts[0] !== 'usernames' || parts[1] !== user.uid) return;
          const categoryId = parts[parts.indexOf('categories') + 1];
          if (!categoryId || categoryId === 'Income') return;
          const data = expenseDoc.data();
          const amount = Number(data.amount);
          const date = data.date ? new Date(data.date) : null;
          if (!Number.isFinite(amount) || amount <= 0 || !date || Number.isNaN(date.getTime())) return;
          if (monthKeyFor(date) === monthKey) totals[categoryId] = (totals[categoryId] || 0) + amount;
        });
        setSpentByCategory(totals);
      },
      (error) => {
        console.error('Could not load budget spending:', error);
        setLoadError('Could not load spending totals. Check your connection and try again.');
      }
    );

    return () => {
      unsubscribeCategories();
      unsubscribeBudgets();
      unsubscribeExpenses();
    };
  }, [db, monthKey, user]);

  const totalBudget = useMemo(() => budgets.reduce((sum, budget) => sum + budget.limit, 0), [budgets]);
  const totalSpent = useMemo(
    () => budgets.reduce((sum, budget) => sum + (spentByCategory[budget.categoryId] || 0), 0),
    [budgets, spentByCategory]
  );
  const remaining = totalBudget - totalSpent;

  const openNewBudget = () => {
    setEditingBudgetId('');
    setSelectedCategoryId(categories[0]?.id || '');
    setLimitText('');
    setModalVisible(true);
  };

  const openEditBudget = (budget: Budget) => {
    setEditingBudgetId(budget.id);
    setSelectedCategoryId(budget.categoryId);
    setLimitText(String(budget.limit));
    setModalVisible(true);
  };

  const saveBudget = async () => {
    const limit = Number(limitText);
    const category = categories.find((item) => item.id === selectedCategoryId);
    if (!user || !category || !Number.isFinite(limit) || limit <= 0) {
      Alert.alert('Check your budget', 'Choose a category and enter a limit greater than zero.');
      return;
    }

    setSaving(true);
    try {
      const budgetId = `${monthKey}_${category.id}`;
      const batch = writeBatch(db);
      batch.set(doc(db, 'usernames', user.uid, 'budgets', budgetId), {
        categoryId: category.id,
        categoryName: category.name,
        limit,
        month: monthKey,
        updatedAt: new Date().toISOString(),
      });
      if (editingBudgetId && editingBudgetId !== budgetId) {
        batch.delete(doc(db, 'usernames', user.uid, 'budgets', editingBudgetId));
      }
      await batch.commit();
      setModalVisible(false);
    } catch (error) {
      console.error('Could not save budget:', error);
      Alert.alert('Unable to save', 'Your budget was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteBudget = (budget: Budget) => {
    Alert.alert('Delete budget?', `Remove the ${budget.categoryName} budget for ${monthLabel}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'usernames', user!.uid, 'budgets', budget.id));
          } catch (error) {
            console.error('Could not delete budget:', error);
            Alert.alert('Unable to delete', 'The budget could not be deleted. Please try again.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>MONTHLY PLAN</Text>
            <Text style={styles.title}>Budgets</Text>
            <Text style={styles.subtitle}>{monthLabel}</Text>
          </View>
          <TouchableOpacity style={styles.assistantButton} onPress={() => setAssistantVisible(true)} accessibilityLabel="Open budget assistant">
            <Ionicons name="chatbubble-ellipses-outline" size={20} color="#6558F5" />
          </TouchableOpacity>
        </View>

        <View style={styles.overviewCard}>
          <Text style={styles.overviewLabel}>Budget remaining</Text>
          <Text style={[styles.overviewAmount, remaining < 0 && styles.overBudgetText]}>
            ${remaining.toFixed(2)}
          </Text>
          <View style={styles.overviewMeta}>
            <Text style={styles.overviewMetaText}>${totalSpent.toFixed(2)} spent</Text>
            <Text style={styles.overviewMetaText}>${totalBudget.toFixed(2)} planned</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[
              styles.progressFill,
              { width: `${totalBudget > 0 ? Math.min(100, (totalSpent / totalBudget) * 100) : 0}%` },
              totalSpent > totalBudget && styles.progressOver,
            ]} />
          </View>
        </View>

        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>Category limits</Text>
          <TouchableOpacity onPress={openNewBudget} style={styles.addButton} accessibilityLabel="Add a budget">
            <Ionicons name="add" size={19} color="#FFFFFF" />
            <Text style={styles.addButtonText}>Add budget</Text>
          </TouchableOpacity>
        </View>

        {loadError ? <Text style={styles.errorText}>{loadError}</Text> : null}
        {budgets.length === 0 && !loadError ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}><Ionicons name="pie-chart-outline" size={25} color="#6558F5" /></View>
            <Text style={styles.emptyTitle}>Set your first spending limit</Text>
            <Text style={styles.emptyText}>Choose a category and monthly amount to keep spending on track.</Text>
            <TouchableOpacity style={styles.emptyAction} onPress={openNewBudget}>
              <Text style={styles.emptyActionText}>Create a budget</Text>
            </TouchableOpacity>
          </View>
        ) : budgets.map((budget) => {
          const spent = spentByCategory[budget.categoryId] || 0;
          const progress = budget.limit > 0 ? spent / budget.limit : 0;
          const isOver = spent > budget.limit;
          return (
            <TouchableOpacity key={budget.id} style={styles.budgetCard} onPress={() => openEditBudget(budget)} activeOpacity={0.85}>
              <View style={styles.budgetHeader}>
                <View style={styles.categoryIcon}><Ionicons name="pricetag-outline" size={18} color="#6558F5" /></View>
                <View style={styles.budgetTitleWrap}>
                  <Text style={styles.budgetTitle}>{budget.categoryName}</Text>
                  <Text style={styles.budgetCaption}>{isOver ? 'Over limit' : `$${(budget.limit - spent).toFixed(2)} left`}</Text>
                </View>
                <Text style={[styles.budgetTotal, isOver && styles.overBudgetText]}>
                  ${spent.toFixed(2)} <Text style={styles.budgetOf}>/ ${budget.limit.toFixed(2)}</Text>
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[
                  styles.progressFill,
                  { width: `${Math.min(100, progress * 100)}%` },
                  isOver && styles.progressOver,
                ]} />
              </View>
              <View style={styles.budgetActions}>
                <Text style={styles.progressLabel}>{Math.round(progress * 100)}% used</Text>
                <TouchableOpacity
                  onPress={() => confirmDeleteBudget(budget)}
                  accessibilityLabel={`Delete ${budget.categoryName} budget`}
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={16} color="#667085" />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingBudgetId ? 'Edit budget' : 'New budget'}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} accessibilityLabel="Close budget form">
                <Ionicons name="close" size={23} color="#667085" />
              </TouchableOpacity>
            </View>
            <Text style={styles.fieldLabel}>Category</Text>
            <View style={styles.categoryChoices}>
              {categories.map((category) => (
                <TouchableOpacity
                  key={category.id}
                  style={[styles.categoryChoice, selectedCategoryId === category.id && styles.categoryChoiceSelected]}
                  onPress={() => setSelectedCategoryId(category.id)}
                >
                  <Text style={[styles.categoryChoiceText, selectedCategoryId === category.id && styles.categoryChoiceTextSelected]}>
                    {category.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.fieldLabel}>Monthly limit</Text>
            <View style={styles.amountInputWrap}>
              <Text style={styles.currencySign}>$</Text>
              <TextInput
                style={styles.amountInput}
                value={limitText}
                onChangeText={setLimitText}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor="#A0A8B5"
                accessibilityLabel="Monthly budget limit"
              />
            </View>
            <TouchableOpacity style={[styles.saveButton, saving && styles.saveButtonDisabled]} onPress={saveBudget} disabled={saving}>
              <Text style={styles.saveButtonText}>{saving ? 'Saving…' : 'Save budget'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={assistantVisible} animationType="slide" onRequestClose={() => setAssistantVisible(false)}>
        <Chatbot onClose={() => setAssistantVisible(false)} />
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  content: { padding: 20, paddingTop: 44, paddingBottom: 100 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  eyebrow: { color: '#6558F5', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: '#1B2333', fontSize: 30, fontWeight: '800', marginTop: 3 },
  subtitle: { color: '#667085', fontSize: 14, marginTop: 2 },
  assistantButton: { width: 44, height: 44, borderRadius: 15, backgroundColor: '#ECEBFF', alignItems: 'center', justifyContent: 'center' },
  overviewCard: { backgroundColor: '#1B2333', borderRadius: 20, padding: 20, marginBottom: 24 },
  overviewLabel: { color: '#D5D9E3', fontSize: 13, fontWeight: '600' },
  overviewAmount: { color: '#FFFFFF', fontSize: 32, fontWeight: '800', marginTop: 4 },
  overBudgetText: { color: '#C2414D' },
  overviewMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, marginBottom: 8 },
  overviewMetaText: { color: '#D5D9E3', fontSize: 12, fontWeight: '600' },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: '#E8EAF0', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: '#6558F5' },
  progressOver: { backgroundColor: '#D9485F' },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { color: '#1B2333', fontSize: 18, fontWeight: '800' },
  addButton: { backgroundColor: '#6558F5', borderRadius: 12, paddingHorizontal: 11, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 4 },
  addButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  errorText: { color: '#B42332', backgroundColor: '#FDE8EC', borderRadius: 12, padding: 12, marginBottom: 12 },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22, alignItems: 'center', marginTop: 6 },
  emptyIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#ECEBFF', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { color: '#1B2333', fontSize: 16, fontWeight: '800', textAlign: 'center' },
  emptyText: { color: '#667085', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 6 },
  emptyAction: { paddingVertical: 10, paddingHorizontal: 16, backgroundColor: '#ECEBFF', borderRadius: 11, marginTop: 15 },
  emptyActionText: { color: '#5146D8', fontWeight: '800' },
  budgetCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 15, marginBottom: 10 },
  budgetHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  categoryIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#ECEBFF', alignItems: 'center', justifyContent: 'center' },
  budgetTitleWrap: { flex: 1, marginLeft: 10 },
  budgetTitle: { color: '#1B2333', fontWeight: '800', fontSize: 14 },
  budgetCaption: { color: '#667085', fontSize: 11, marginTop: 3 },
  budgetTotal: { color: '#1B2333', fontWeight: '800', fontSize: 13 },
  budgetOf: { color: '#667085', fontSize: 11, fontWeight: '500' },
  budgetActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  progressLabel: { color: '#667085', fontSize: 11, fontWeight: '600' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(27,35,51,0.42)' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, paddingBottom: 34 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  modalTitle: { color: '#1B2333', fontSize: 20, fontWeight: '800' },
  fieldLabel: { color: '#344054', fontSize: 13, fontWeight: '700', marginBottom: 9 },
  categoryChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  categoryChoice: { borderWidth: 1, borderColor: '#E3E6EE', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 18 },
  categoryChoiceSelected: { backgroundColor: '#ECEBFF', borderColor: '#6558F5' },
  categoryChoiceText: { color: '#667085', fontSize: 12, fontWeight: '600' },
  categoryChoiceTextSelected: { color: '#5146D8' },
  amountInputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#D8DDE7', borderRadius: 12, height: 48, paddingHorizontal: 13, marginBottom: 18 },
  currencySign: { color: '#667085', fontSize: 17, fontWeight: '700', marginRight: 7 },
  amountInput: { flex: 1, height: '100%', color: '#1B2333', fontSize: 16 },
  saveButton: { height: 48, borderRadius: 13, backgroundColor: '#6558F5', alignItems: 'center', justifyContent: 'center' },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});

export default Budgets;
