import React, { useEffect, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { collection, collectionGroup, getFirestore, onSnapshot } from 'firebase/firestore';
import { useNavigation } from '@react-navigation/native';
import { auth } from '../fireconfig';
import DropdownMenu from '@/components/DropdownMenu';

type Transaction = {
  id: string;
  amount: number;
  description: string;
  date: Date;
  type: 'income' | 'expense';
  category?: string;
};

const { height } = Dimensions.get('window');

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [greeting, setGreeting] = useState('');
  const [monthlyExpenseTotal, setMonthlyExpenseTotal] = useState(0);
  const [monthlyIncomeTotal, setMonthlyIncomeTotal] = useState(0);
  const [allTimeBalance, setAllTimeBalance] = useState(0);
  const [previousMonthExpenses, setPreviousMonthExpenses] = useState(0);
  const [topSpendingCategory, setTopSpendingCategory] = useState<{ name: string; amount: number } | null>(null);
  const [categoryNames, setCategoryNames] = useState<Record<string, string>>({});
  const savingsRate = monthlyIncomeTotal > 0
    ? ((monthlyIncomeTotal - monthlyExpenseTotal) / monthlyIncomeTotal) * 100
    : 0;

  useEffect(() => {
    const updateGreeting = () => {
      const hour = new Date().getHours();
      if (hour >= 5 && hour < 12) setGreeting('Good morning');
      else if (hour >= 12 && hour < 17) setGreeting('Good afternoon');
      else if (hour >= 17 && hour < 21) setGreeting('Good evening');
      else setGreeting('Welcome back');
    };
    updateGreeting();
    const interval = setInterval(updateGreeting, 3600000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const db = getFirestore();
    const unsubscribeCategories = onSnapshot(collection(db, 'usernames', user.uid, 'categories'), (snapshot) => {
      const names: Record<string, string> = {};
      snapshot.forEach((categoryDoc) => {
        names[categoryDoc.id] = String(categoryDoc.data().name || categoryDoc.id);
      });
      setCategoryNames(names);
    }, (error) => {
      console.error('Could not load category names:', error);
    });
    const unsubscribe = onSnapshot(collectionGroup(db, 'expenses'), (snapshot) => {
      const now = new Date();
      const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const previousMonthCutoffDay = Math.min(
        now.getDate(),
        new Date(now.getFullYear(), now.getMonth(), 0).getDate()
      );
      const transactions: Transaction[] = [];
      let income = 0;
      let expense = 0;
      let previousExpense = 0;
      let lifetimeBalance = 0;
      const categoryTotals: Record<string, number> = {};

      snapshot.forEach((doc) => {
        const pathParts = doc.ref.path.split('/');
        if (pathParts[0] !== 'usernames' || pathParts[1] !== user.uid) return;
        const data = doc.data();
        const amount = Number(data.amount);
        const date = data.date ? new Date(data.date) : null;
        if (!Number.isFinite(amount) || amount <= 0 || !date || Number.isNaN(date.getTime())) return;

        const isIncome = doc.ref.path.includes('/Income/');
        const category = data.category || pathParts[pathParts.indexOf('categories') + 1] || 'Other';
        transactions.push({
          id: doc.id,
          amount,
          date,
          description: data.title || data.description || (isIncome ? 'Income' : 'Expense'),
          type: isIncome ? 'income' : 'expense',
          category,
        });

        lifetimeBalance += isIncome ? amount : -amount;
        if (date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()) {
          if (isIncome) income += amount;
          else {
            expense += amount;
            categoryTotals[category] = (categoryTotals[category] || 0) + amount;
          }
        } else if (
          date.getMonth() === previousMonth.getMonth() &&
          date.getFullYear() === previousMonth.getFullYear() &&
          date.getDate() <= previousMonthCutoffDay &&
          !isIncome
        ) {
          previousExpense += amount;
        }
      });

      setRecentTransactions(transactions.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 5));
      setMonthlyIncomeTotal(income);
      setMonthlyExpenseTotal(expense);
      setAllTimeBalance(lifetimeBalance);
      setPreviousMonthExpenses(previousExpense);
      const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0];
      setTopSpendingCategory(topCategory ? { name: topCategory[0], amount: topCategory[1] } : null);
    });

    return () => {
      unsubscribe();
      unsubscribeCategories();
    };
  }, []);

  const openTransactions = () => navigation.navigate('Transactions');
  const openIncome = () => navigation.navigate('Expenses', { screen: 'Income' });
  const openExpense = () => navigation.navigate('Expenses', { screen: 'Food' });

  const renderTransaction = (item: Transaction) => (
    <View style={styles.transactionItem} key={item.id}>
      <View style={[styles.transactionIcon, item.type === 'income' ? styles.incomeIcon : styles.expenseIcon]}>
        <Ionicons
          name={item.type === 'income' ? 'arrow-down-outline' : 'arrow-up-outline'}
          size={18}
          color={item.type === 'income' ? '#5146D8' : '#D9485F'}
        />
      </View>
      <View style={styles.transactionText}>
        <Text style={styles.transactionDescription} numberOfLines={1}>{item.description}</Text>
        <Text style={styles.transactionDate}>
          {item.date.toLocaleDateString([], { day: 'numeric', month: 'short' })}
        </Text>
      </View>
      <Text style={[styles.transactionAmount, item.type === 'income' ? styles.incomeText : styles.expenseText]}>
        {item.type === 'income' ? '+' : '-'}${item.amount.toFixed(2)}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.welcomeText}>{greeting}</Text>
            <Text style={styles.brand}>Your overview</Text>
          </View>
          <DropdownMenu />
        </View>

        <View style={styles.balanceCard}>
          <View style={styles.balanceTop}>
            <View>
              <Text style={styles.balanceLabel}>All-time balance</Text>
              <Text style={styles.balanceAmount}>${allTimeBalance.toFixed(2)}</Text>
            </View>
            <View style={styles.cardBadge}>
              <Ionicons name="shield-checkmark" size={14} color="#E8E6FF" />
              <Text style={styles.cardBadgeText}>All activity</Text>
            </View>
          </View>
          <View style={styles.budgetTrack}>
            <View
              style={[
                styles.budgetProgress,
                { width: `${monthlyIncomeTotal > 0 ? Math.min(100, (monthlyExpenseTotal / monthlyIncomeTotal) * 100) : 0}%` },
              ]}
            />
          </View>
          <View style={styles.budgetMeta}>
            <Text style={styles.budgetMetaText}>Monthly spending</Text>
            <Text style={styles.budgetMetaValue}>
              {monthlyIncomeTotal > 0
                ? `${Math.min(100, (monthlyExpenseTotal / monthlyIncomeTotal) * 100).toFixed(0)}%`
                : '0%'}
            </Text>
          </View>
        </View>

        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryIconGreen}>
              <Feather name="arrow-down-left" size={16} color="#5146D8" />
            </View>
            <View>
              <Text style={styles.summaryLabel}>Income</Text>
              <Text style={styles.summaryValue}>${monthlyIncomeTotal.toFixed(2)}</Text>
            </View>
          </View>
          <View style={styles.summaryCard}>
            <View style={styles.summaryIconPink}>
              <Feather name="arrow-up-right" size={16} color="#D9485F" />
            </View>
            <View>
              <Text style={styles.summaryLabel}>Spent</Text>
              <Text style={styles.summaryValue}>${monthlyExpenseTotal.toFixed(2)}</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.sheet}>
        <View style={styles.sheetHandle} />
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickAction} onPress={openIncome} activeOpacity={0.85}>
            <View style={styles.quickActionIconGreen}>
              <Ionicons name="arrow-down-outline" size={20} color="#5146D8" />
            </View>
            <Text style={styles.quickActionText}>Add income</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={openExpense} activeOpacity={0.85}>
            <View style={styles.quickActionIconPink}>
              <Ionicons name="arrow-up-outline" size={20} color="#D9485F" />
            </View>
            <Text style={styles.quickActionText}>Add expense</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={openTransactions} activeOpacity={0.85}>
            <View style={styles.quickActionIconBlue}>
              <Ionicons name="time-outline" size={20} color="#3D6DEB" />
            </View>
            <Text style={styles.quickActionText}>History</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.insightCard}>
          <View style={styles.insightColumn}>
            <Text style={styles.insightLabel}>Top category this month</Text>
            <Text style={styles.insightValue} numberOfLines={1}>
              {topSpendingCategory
                ? categoryNames[topSpendingCategory.name] || topSpendingCategory.name
                : 'No spending yet'}
            </Text>
            {topSpendingCategory && (
              <Text style={styles.insightDetail}>${topSpendingCategory.amount.toFixed(2)}</Text>
            )}
          </View>
          <View style={styles.insightDivider} />
          <View style={styles.insightColumn}>
            <Text style={styles.insightLabel}>vs. last month to date</Text>
            <Text style={[
              styles.insightValue,
              monthlyExpenseTotal <= previousMonthExpenses ? styles.insightPositive : styles.insightNegative,
            ]}>
              {monthlyExpenseTotal === previousMonthExpenses
                ? '— $0.00'
                : `${monthlyExpenseTotal < previousMonthExpenses ? '↓' : '↑'} $${Math.abs(monthlyExpenseTotal - previousMonthExpenses).toFixed(2)}`}
            </Text>
            <Text style={styles.insightDetail}>
              {monthlyExpenseTotal === previousMonthExpenses
                ? 'no change in spending'
                : monthlyExpenseTotal < previousMonthExpenses ? 'less spent' : 'more spent'}
            </Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent activity</Text>
          <TouchableOpacity onPress={openTransactions}>
            <Text style={styles.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>

        {recentTransactions.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="wallet-outline" size={28} color="#5146D8" />
            </View>
            <Text style={styles.emptyTitle}>No transactions yet</Text>
            <Text style={styles.emptyText}>Add an income or expense to start tracking.</Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.transactionList}
          >
            {recentTransactions.map(renderTransaction)}
          </ScrollView>
        )}

        {monthlyIncomeTotal > 0 && (
          <View style={styles.savingsPill}>
            <Text style={styles.savingsText}>Monthly savings</Text>
            <Text style={styles.savingsValue}>{savingsRate.toFixed(0)}%</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  header: { height: height * 0.42, backgroundColor: '#6558F5', paddingHorizontal: 20, paddingTop: 34 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  brand: { color: '#FFFFFF', fontSize: 24, fontWeight: '800', letterSpacing: -0.5, marginTop: 2 },
  welcomeText: { color: '#F3F0FF', fontSize: 13, fontWeight: '700' },
  balanceCard: {
    marginTop: 20,
    backgroundColor: '#1B2333',
    borderRadius: 20,
    padding: 18,
    flexDirection: 'column',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceTop: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
  cardBadge: { height: 28, borderRadius: 14, backgroundColor: 'rgba(188,233,218,0.12)', paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardBadgeText: { color: '#E8E6FF', fontSize: 11, fontWeight: '700' },
  balanceLabel: { color: '#E8E6FF', fontSize: 13, fontWeight: '600' },
  balanceAmount: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', marginTop: 4 },
  addButton: {
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addButtonText: { color: '#1B2333', fontWeight: '800' },
  budgetTrack: { height: 5, width: '100%', backgroundColor: 'rgba(188,233,218,0.18)', borderRadius: 3, marginTop: 14, overflow: 'hidden' },
  budgetProgress: { height: '100%', backgroundColor: '#B9B2FF', borderRadius: 3 },
  budgetMeta: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 },
  budgetMetaText: { color: '#E8E6FF', fontSize: 11, fontWeight: '600' },
  budgetMetaValue: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  summaryRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  summaryCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryIconGreen: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#ECEBFF', alignItems: 'center', justifyContent: 'center' },
  summaryIconPink: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#FDE8EC', alignItems: 'center', justifyContent: 'center' },
  summaryLabel: { color: '#667085', fontSize: 11, fontWeight: '600' },
  summaryValue: { color: '#1B2333', fontSize: 14, fontWeight: '800', marginTop: 1 },
  sheet: {
    position: 'absolute',
    top: height * 0.42,
    bottom: 68,
    left: 0,
    right: 0,
    backgroundColor: '#F5F6FA',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
  },
  sheetHandle: { width: 42, height: 4, borderRadius: 2, backgroundColor: '#D7E5DF', alignSelf: 'center', marginTop: 10 },
  quickActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, marginBottom: 4 },
  quickAction: { width: '31%', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 10 },
  quickActionIconGreen: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#ECEBFF', alignItems: 'center', justifyContent: 'center' },
  quickActionIconPink: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FDE8EC', alignItems: 'center', justifyContent: 'center' },
  quickActionIconBlue: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#E5ECFF', alignItems: 'center', justifyContent: 'center' },
  quickActionText: { color: '#1B2333', fontSize: 11, fontWeight: '800', marginTop: 6 },
  insightCard: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12, marginTop: 8, marginBottom: 4 },
  insightColumn: { flex: 1 },
  insightDivider: { width: 1, backgroundColor: '#E7EAF0', marginHorizontal: 12 },
  insightLabel: { color: '#667085', fontSize: 11, fontWeight: '600' },
  insightValue: { color: '#1B2333', fontSize: 14, fontWeight: '800', marginTop: 4 },
  insightDetail: { color: '#667085', fontSize: 11, marginTop: 2 },
  insightPositive: { color: '#12805C' },
  insightNegative: { color: '#C2414D' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 8 },
  sectionTitle: { color: '#1B2333', fontSize: 18, fontWeight: '800' },
  seeAll: { color: '#5146D8', fontSize: 13, fontWeight: '800' },
  transactionList: { paddingBottom: 8 },
  transactionItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12, marginBottom: 8 },
  transactionIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  incomeIcon: { backgroundColor: '#ECEBFF' },
  expenseIcon: { backgroundColor: '#FDE8EC' },
  transactionText: { flex: 1, marginLeft: 10 },
  transactionDescription: { color: '#1B2333', fontSize: 14, fontWeight: '800' },
  transactionDate: { color: '#667085', fontSize: 12, marginTop: 3 },
  transactionAmount: { fontSize: 14, fontWeight: '800' },
  incomeText: { color: '#5146D8' },
  expenseText: { color: '#D9485F' },
  emptyState: { alignItems: 'center', paddingVertical: 24 },
  emptyIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#ECEBFF', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  emptyTitle: { color: '#1B2333', fontSize: 16, fontWeight: '800' },
  emptyText: { color: '#667085', fontSize: 13, marginTop: 4 },
  savingsPill: { position: 'absolute', bottom: 8, left: 20, right: 20, borderRadius: 12, backgroundColor: '#1B2333', paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between' },
  savingsText: { color: '#E8E6FF', fontWeight: '600' },
  savingsValue: { color: '#FFFFFF', fontWeight: '800' },
});
