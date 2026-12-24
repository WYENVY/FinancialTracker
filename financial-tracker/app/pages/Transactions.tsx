import { collectionGroup, deleteDoc, doc, getFirestore, onSnapshot, updateDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { Alert, FlatList, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { auth } from '../fireconfig';

type Transaction = {
    id: string;
    amount: number;
    description: string;
    date: Date;
    category?: string;
    path: string;
    notes?: string;
};

type TimeRange = 'day' | 'week' | 'month' | 'year' | 'all';

type TransactionType = 'income' | 'expense' | 'all';

export default function TransactionHistoryScreen() {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [filteredTransactions, setFilteredTransactions] = useState<Transaction[]>([]);
    const [selectedTimeRange, setSelectedTimeRange] = useState<TimeRange>('all');
    const [selectedType, setSelectedType] = useState<TransactionType>('all');
    const [totalBalance, setTotalBalance] = useState<number>(0);
    const [totalIncome, setTotalIncome] = useState<number>(0);
    const [totalExpense, setTotalExpense] = useState<number>(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
    const [editTitle, setEditTitle] = useState('');
    const [editNotes, setEditNotes] = useState('');
    const [editAmount, setEditAmount] = useState('');
    const [editDate, setEditDate] = useState('');
    const [savingEdit, setSavingEdit] = useState(false);

    const [transactionsByMonth, setTransactionsByMonth] = useState<{[key: string]: Transaction[]}>({});

    useEffect(() => {
        const user = auth.currentUser;
        if (!user) return;

        const db = getFirestore();
        const expensesRef = collectionGroup(db, 'expenses');

        const unsubscribe = onSnapshot(expensesRef, (snapshot) => {
            const fetchedTransactions: Transaction[] = [];

            let income = 0;
            let expense = 0;

            snapshot.forEach((doc) => {
                const pathParts = doc.ref.path.split('/');
                if (pathParts[0] !== 'usernames' || pathParts[1] !== user.uid) return;

                const data = doc.data();
                const amount = parseFloat(data.amount);
                const date = new Date(data.date);
                const description = data.title || data.description || 'Transaction';
                const isIncome = doc.ref.path.includes('/Income/');

                if (!isNaN(amount) && !isNaN(date.getTime())) {
                    const finalAmount = isIncome ? amount : -amount;

                    const transaction: Transaction = {
                        id: doc.id,
                        amount: finalAmount,
                        date,
                        description,
                        category: data.category || pathParts[pathParts.indexOf('categories') + 1],
                        path: doc.ref.path,
                        notes: data.description || '',
                    };

                    fetchedTransactions.push(transaction);

                    if (isIncome) {
                        income += finalAmount;
                    } else {
                        expense += Math.abs(finalAmount);
                    }
                }
            });
            // Filters transactions based on selected time range and transaction type
            fetchedTransactions.sort((a, b) => b.date.getTime() - a.date.getTime());

            setTransactions(fetchedTransactions);
            setTotalIncome(income);
            setTotalExpense(expense);
            setTotalBalance(income - expense);

            const filtered = filterTransactions(fetchedTransactions, selectedTimeRange, selectedType);
            setFilteredTransactions(filtered);
            groupTransactionsByMonth(filtered);
        });

        return () => unsubscribe();
    }, []);

    const calculateTotals = (transactionList: Transaction[]) => {
        let income = 0;
        let expense = 0;

        transactionList.forEach(transaction => {
            if (transaction.amount > 0) {
                income += transaction.amount;
            } else {
                expense += Math.abs(transaction.amount);
            }
        });

        setTotalIncome(income);
        setTotalExpense(expense);
    };

    const filterTransactions = (
        allTransactions: Transaction[] = transactions,
        timeRange: TimeRange = selectedTimeRange,
        type: TransactionType = selectedType,
        searchOverride?: string
    ) => {
        const now = new Date();
        const timeFiltered = allTransactions.filter(transaction => {
            const transactionDate = transaction.date;

            switch (timeRange) {
                case 'day':
                    return (
                        transactionDate.getDate() === now.getDate() &&
                        transactionDate.getMonth() === now.getMonth() &&
                        transactionDate.getFullYear() === now.getFullYear()
                    );
                case 'week':
                    return (now.getTime() - transactionDate.getTime()) <= 7 * 24 * 60 * 60 * 1000;
                case 'month':
                    return (now.getTime() - transactionDate.getTime()) <= 30 * 24 * 60 * 60 * 1000;
                case 'year':
                    return (now.getTime() - transactionDate.getTime()) <= 365 * 24 * 60 * 60 * 1000;
                case 'all':
                default:
                    return true;
            }
        });

        const typeFiltered = timeFiltered.filter(transaction => {
            switch (type) {
                case 'income':
                    return transaction.amount > 0;
                case 'expense':
                    return transaction.amount < 0;
                case 'all':
                default:
                    return true;
            }
        });
        const query = (searchOverride ?? searchQuery).trim().toLowerCase();
        if (!query) return typeFiltered;
        return typeFiltered.filter(transaction =>
            transaction.description.toLowerCase().includes(query) ||
            (transaction.category?.toLowerCase().includes(query) ?? false)
        );
    };

    const handleTimeRangeChange = (range: TimeRange) => {
        setSelectedTimeRange(range);
        const filtered = filterTransactions(transactions, range, selectedType);
        setFilteredTransactions(filtered);
        calculateTotals(filtered);
        groupTransactionsByMonth(filtered);
    };

    const handleTypeChange = (type: TransactionType) => {
        setSelectedType(type);
        const filtered = filterTransactions(transactions, selectedTimeRange, type);
        setFilteredTransactions(filtered);
        calculateTotals(filtered);
        groupTransactionsByMonth(filtered);
    };

    const handleSearchChange = (text: string) => {
        setSearchQuery(text);
        const filtered = filterTransactions(transactions, selectedTimeRange, selectedType, text);
        setFilteredTransactions(filtered);
        calculateTotals(filtered);
        groupTransactionsByMonth(filtered);
    };

    const handleDelete = (transaction: Transaction) => {
        Alert.alert(
            'Delete transaction?',
            `Remove "${transaction.description}"?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await deleteDoc(doc(getFirestore(), transaction.path));
                        } catch (error) {
                            console.error('Error deleting transaction:', error);
                            Alert.alert('Error', 'Could not delete this transaction.');
                        }
                    },
                },
            ]
        );
    };

    const startEditing = (transaction: Transaction) => {
        setEditingTransaction(transaction);
        setEditTitle(transaction.description);
        setEditNotes(transaction.notes || '');
        setEditAmount(Math.abs(transaction.amount).toFixed(2));
        const year = transaction.date.getFullYear();
        const month = String(transaction.date.getMonth() + 1).padStart(2, '0');
        const day = String(transaction.date.getDate()).padStart(2, '0');
        setEditDate(`${year}-${month}-${day}`);
    };

    const saveEdit = async () => {
        if (!editingTransaction) return;
        const amount = Number(editAmount);
        const date = new Date(`${editDate}T12:00:00`);
        if (!editTitle.trim() || !Number.isFinite(amount) || amount <= 0 || Number.isNaN(date.getTime())) {
            Alert.alert('Check transaction details', 'Enter a title, a positive amount, and a valid date.');
            return;
        }

        setSavingEdit(true);
        try {
            await updateDoc(doc(getFirestore(), editingTransaction.path), {
                title: editTitle.trim(),
                description: editNotes.trim(),
                amount,
                date: date.toISOString(),
            });
            setEditingTransaction(null);
        } catch (error) {
            console.error('Error updating transaction:', error);
            Alert.alert('Unable to save', 'The transaction could not be updated. Please try again.');
        } finally {
            setSavingEdit(false);
        }
    };

    const groupTransactionsByMonth = (filteredList: Transaction[]) => {
        const grouped: {[key: string]: Transaction[]} = {};

        filteredList.forEach(transaction => {
            const date = transaction.date;
            const monthYear = `${date.toLocaleString('default', { month: 'long' })} ${date.getFullYear()}`;

            if (!grouped[monthYear]) {
                grouped[monthYear] = [];
            }

            grouped[monthYear].push(transaction);
        });

        setTransactionsByMonth(grouped);
    };

    const formatCurrency = (amount: number) => {
        return `$${Math.abs(amount).toFixed(2)}`;
    };

    const renderTransactionItem = ({ item }: { item: Transaction }) => {
        const isIncome = item.amount > 0;
        const time = item.date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        const day = item.date.getDate();
        const month = item.date.toLocaleString('default', { month: 'short' });

        return (
            <View style={styles.transactionItem}>
                <View style={styles.transactionLeftContent}>
                    <Text style={styles.transactionDescription}>{item.description}</Text>
                    <Text style={styles.transactionTime}>
                        {time} - {month} {day}
                    </Text>
                    {item.category && (
                        <Text style={styles.transactionCategory}>{item.category}</Text>
                    )}
                </View>
                <View style={styles.transactionRightContent}>
                    <Text style={[
                        styles.transactionAmount,
                        isIncome ? styles.incomeText : styles.expenseText
                    ]}>
                        {isIncome ? '+' : '-'}{formatCurrency(item.amount)}
                    </Text>
                    <View style={styles.transactionActions}>
                        <TouchableOpacity
                            style={styles.actionButton}
                            onPress={() => startEditing(item)}
                            accessibilityLabel={`Edit ${item.description}`}
                        >
                            <Ionicons name="create-outline" size={17} color="#5146D8" />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.actionButton}
                            onPress={() => handleDelete(item)}
                            accessibilityLabel={`Delete ${item.description}`}
                        >
                            <Ionicons name="trash-outline" size={17} color="#B86470" />
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        );
    };

    const renderMonthHeader = (monthName: string) => (
        <View style={styles.monthHeader}>
            <Text style={styles.monthTitle}>{monthName}</Text>
        </View>
    );

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>History</Text>

                <View style={styles.balanceContainer}>
                    <Text style={styles.balanceLabel}>All-time balance</Text>
                    <Text style={styles.balanceAmount}>${totalBalance.toFixed(2)}</Text>
                </View>

                <View style={styles.statsContainer}>
                    <TouchableOpacity
                        style={[
                            styles.statsCard,
                            selectedType === 'income' && styles.selectedCard
                        ]}
                        onPress={() => handleTypeChange(selectedType === 'income' ? 'all' : 'income')}
                    >
                        <Text style={styles.statsLabel}>Income</Text>
                        <Text style={styles.incomeAmount}>${totalIncome.toFixed(2)}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[
                            styles.statsCard,
                            selectedType === 'expense' && styles.selectedCard
                        ]}
                        onPress={() => handleTypeChange(selectedType === 'expense' ? 'all' : 'expense')}
                    >
                        <Text style={styles.statsLabel}>Expense</Text>
                        <Text style={styles.expenseAmount}>${totalExpense.toFixed(2)}</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.whiteSheet}>
                <View style={styles.contentPadding}>
                    <View style={styles.searchContainer}>
                        <Ionicons name="search-outline" size={19} color="#667085" />
                        <TextInput
                            style={styles.searchInput}
                            value={searchQuery}
                            onChangeText={handleSearchChange}
                            placeholder="Search transactions"
                            placeholderTextColor="#667085"
                            autoCorrect={false}
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity onPress={() => handleSearchChange('')}>
                                <Ionicons name="close-circle" size={18} color="#667085" />
                            </TouchableOpacity>
                        )}
                    </View>
                    <View style={styles.timeRangeSelector}>
                        <TouchableOpacity
                            style={[
                                styles.timeRangeButton,
                                selectedTimeRange === 'day' && styles.selectedTimeRange
                            ]}
                            onPress={() => handleTimeRangeChange('day')}
                        >
                            <Text style={[
                                styles.timeRangeText,
                                selectedTimeRange === 'day' && styles.selectedTimeRangeText
                            ]}>
                                Day
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[
                                styles.timeRangeButton,
                                selectedTimeRange === 'week' && styles.selectedTimeRange
                            ]}
                            onPress={() => handleTimeRangeChange('week')}
                        >
                            <Text style={[
                                styles.timeRangeText,
                                selectedTimeRange === 'week' && styles.selectedTimeRangeText
                            ]}>
                                Week
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[
                                styles.timeRangeButton,
                                selectedTimeRange === 'month' && styles.selectedTimeRange
                            ]}
                            onPress={() => handleTimeRangeChange('month')}
                        >
                            <Text style={[
                                styles.timeRangeText,
                                selectedTimeRange === 'month' && styles.selectedTimeRangeText
                            ]}>
                                Month
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[
                                styles.timeRangeButton,
                                selectedTimeRange === 'year' && styles.selectedTimeRange
                            ]}
                            onPress={() => handleTimeRangeChange('year')}
                        >
                            <Text style={[
                                styles.timeRangeText,
                                selectedTimeRange === 'year' && styles.selectedTimeRangeText
                            ]}>
                                Year
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[
                                styles.timeRangeButton,
                                selectedTimeRange === 'all' && styles.selectedTimeRange
                            ]}
                            onPress={() => handleTimeRangeChange('all')}
                        >
                            <Text style={[
                                styles.timeRangeText,
                                selectedTimeRange === 'all' && styles.selectedTimeRangeText
                            ]}>
                                All
                            </Text>
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
                        {Object.keys(transactionsByMonth).length === 0 ? (
                            <Text style={styles.emptyText}>No transactions in this time period</Text>
                        ) : (
                            Object.entries(transactionsByMonth).map(([month, monthTransactions]) => (
                                <View key={month} style={styles.monthGroup}>
                                    {renderMonthHeader(month)}
                                    <FlatList
                                        data={monthTransactions}
                                        renderItem={renderTransactionItem}
                                        keyExtractor={item => item.id}
                                        scrollEnabled={false}
                                    />
                                </View>
                            ))
                        )}
                    </ScrollView>
                </View>
            </View>
            <Modal
                visible={editingTransaction !== null}
                transparent
                animationType="slide"
                onRequestClose={() => setEditingTransaction(null)}
            >
                <View style={styles.modalBackdrop}>
                    <View style={styles.editModal}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Edit transaction</Text>
                            <TouchableOpacity onPress={() => setEditingTransaction(null)} accessibilityLabel="Close edit transaction form">
                                <Ionicons name="close" size={23} color="#667085" />
                            </TouchableOpacity>
                        </View>
                        <Text style={styles.editLabel}>Title</Text>
                        <TextInput
                            style={styles.editInput}
                            value={editTitle}
                            onChangeText={setEditTitle}
                            placeholder="Transaction title"
                            accessibilityLabel="Transaction title"
                        />
                        <Text style={styles.editLabel}>Amount</Text>
                        <TextInput
                            style={styles.editInput}
                            value={editAmount}
                            onChangeText={setEditAmount}
                            keyboardType="decimal-pad"
                            placeholder="0.00"
                            accessibilityLabel="Transaction amount"
                        />
                        <Text style={styles.editLabel}>Date</Text>
                        <TextInput
                            style={styles.editInput}
                            value={editDate}
                            onChangeText={setEditDate}
                            placeholder="YYYY-MM-DD"
                            accessibilityLabel="Transaction date, year month day"
                        />
                        <Text style={styles.editLabel}>Note (optional)</Text>
                        <TextInput
                            style={[styles.editInput, styles.noteInput]}
                            value={editNotes}
                            onChangeText={setEditNotes}
                            placeholder="Add a note"
                            multiline
                            accessibilityLabel="Transaction note"
                        />
                        <TouchableOpacity
                            style={[styles.saveButton, savingEdit && styles.saveButtonDisabled]}
                            onPress={saveEdit}
                            disabled={savingEdit}
                        >
                            <Text style={styles.saveButtonText}>{savingEdit ? 'Saving…' : 'Save changes'}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const { height } = Dimensions.get('window');
const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#6558F5',
    },
    header: {
        padding: 20,
        paddingTop: 40,
    },
    whiteSheet: {
        position: 'absolute',
        top: height * 0.45,
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#F5F6FA',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
    },
    contentPadding: {
        padding: 20,
        flex: 1,
    },
    searchContainer: {
        height: 44,
        borderRadius: 12,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E3EEE8',
        paddingHorizontal: 12,
        marginBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    searchInput: {
        flex: 1,
        height: '100%',
        color: '#1B2333',
        fontSize: 14,
    },
    title: {
        fontSize: 32,
        fontWeight: 'bold',
        color: '#1B2333',
        marginBottom: 20,
    },
    balanceContainer: {
        backgroundColor: '#6558F5',
        borderRadius: 16,
        paddingVertical: 20,
        paddingHorizontal: 20,
        alignItems: 'center',
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
        elevation: 4,
    },
    balanceLabel: {
        color: '#1B2333',
        fontSize: 16,
        fontWeight: '500',
        marginBottom: 8,
    },
    balanceAmount: {
        color: '#fff',
        fontSize: 24,
        fontWeight: 'bold',
    },
    statsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    statsCard: {
        backgroundColor: '#ECEBFF',
        borderRadius: 12,
        padding: 16,
        width: '48%',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#ECEBFF',
    },
    selectedCard: {
        borderColor: '#1B2333',
    },
    statsLabel: {
        color: '#1B2333',
        fontSize: 16,
        marginBottom: 8,
        fontWeight: '500',
    },
    incomeAmount: {
        color: '#6558F5',
        fontSize: 20,
        fontWeight: 'bold',
    },
    expenseAmount: {
        color: '#6558F5',
        fontSize: 20,
        fontWeight: 'bold',
    },
    timeRangeSelector: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
        backgroundColor: '#ECEBFF',
        borderRadius: 20,
        padding: 6,
    },
    timeRangeButton: {
        flex: 1,
        padding: 8,
        alignItems: 'center',
        borderRadius: 16,
    },
    selectedTimeRange: {
        backgroundColor: '#6558F5',
    },
    timeRangeText: {
        color: '#1B2333',
        fontSize: 14,
        fontWeight: '500',
    },
    selectedTimeRangeText: {
        color: '#ffffff',
        fontWeight: 'bold',
    },
    scrollContent: {
        flex: 1,
        marginBottom: 60,
    },
    monthGroup: {
        marginBottom: 16,
    },
    monthHeader: {
        backgroundColor: '#ECEBFF',
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 12,
        marginBottom: 8,
    },
    monthTitle: {
        color: '#1B2333',
        fontSize: 18,
        fontWeight: 'bold',
    },
    transactionItem: {
        backgroundColor: '#F5F6FA',
        borderRadius: 12,
        padding: 16,
        marginBottom: 8,
        flexDirection: 'row',
        justifyContent: 'space-between',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
    },
    transactionLeftContent: {
        flex: 1,
    },
    transactionRightContent: {
        alignItems: 'flex-end',
        justifyContent: 'center',
    },
    transactionActions: {
        flexDirection: 'row',
        gap: 6,
        marginTop: 7,
    },
    actionButton: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: '#ECEBFF',
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalBackdrop: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(27,35,51,0.42)',
    },
    editModal: {
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 22,
        paddingBottom: 34,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    modalTitle: { color: '#1B2333', fontSize: 20, fontWeight: '800' },
    editLabel: { color: '#344054', fontSize: 12, fontWeight: '700', marginBottom: 6 },
    editInput: {
        height: 44,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#D8DDE7',
        paddingHorizontal: 12,
        color: '#1B2333',
        marginBottom: 12,
        backgroundColor: '#FFFFFF',
    },
    noteInput: { height: 64, paddingTop: 10, textAlignVertical: 'top' },
    saveButton: {
        height: 48,
        borderRadius: 13,
        backgroundColor: '#6558F5',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 2,
    },
    saveButtonDisabled: { opacity: 0.6 },
    saveButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
    transactionDescription: {
        color: '#1B2333',
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    transactionCategory: {
        color: '#6B6B6B',
        fontSize: 14,
        marginTop: 2,
    },
    transactionTime: {
        color: '#9E9E9E',
        fontSize: 12,
    },
    transactionAmount: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    incomeText: {
        color: '#6558F5',
    },
    expenseText: {
        color: '#6558F5',
    },
    emptyText: {
        color: '#6B6B6B',
        textAlign: 'center',
        marginTop: 40,
        fontSize: 16,
    },
});