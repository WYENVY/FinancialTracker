// npx expo install @react-native-community/datetimepicker
import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { getAuth } from 'firebase/auth';
import { getFirestore, collection, addDoc } from 'firebase/firestore';
import DateTimePicker from '@react-native-community/datetimepicker';

export default function AddExpense({ categoryId }: { categoryId?: string }) {
    const [date, setDate] = useState<Date | null>(new Date());
    const [showPicker, setShowPicker] = useState(false);
    const [category, setCategory] = useState('');
    const [amount, setAmount] = useState('');
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [amountError, setAmountError] = useState('');

    useEffect(() => {
        if (categoryId) setCategory(categoryId);
    }, [categoryId]);

    const formattedDate = date
        ? `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1)
            .toString()
            .padStart(2, '0')}/${date.getFullYear()}`
        : '';

    // validate amount
    const validateForm = () => {
        const amountRegex = /^\d+(\.\d{0,2})?$/;
        if (!amountRegex.test(amount) || Number(amount) <= 0) {
            setAmountError('Amount must be a valid number with up to 2 decimal places');
            return false;
        } else {
            setAmountError('');
            return true;
        }
    };

    const handleAddExpense = async () => {
        const auth = getAuth();
        const db = getFirestore();
        const user = auth.currentUser;

        if (!user) {
            Alert.alert('Error', 'User not logged in.');
            return;
        }

        if (!categoryId || !title || !date || !validateForm()) {
            Alert.alert('Validation', 'Please fill in all required fields correctly.');
            return;
        }


        try {
            const expenseData = {
                title,
                description,
                amount: parseFloat(amount),
                date: date.toISOString(),
                createdAt: new Date().toISOString(),
            };

            await addDoc(
                collection(db, 'usernames', user.uid, 'categories', categoryId, 'expenses'),
                expenseData
            );

            Alert.alert('Success', 'Expense added!');
            setDate(new Date());
            setAmount('');
            setTitle('');
            setDescription('');
        } catch (error) {
            console.error('Error adding expense: ', error);
            Alert.alert('Error', 'Failed to add expense.');
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.heading}>Add Expense</Text>

            <View style={{ marginBottom: 8 }}>
                <Text style={{ fontSize: 14, color: '#1B2333', marginBottom: 4 }}>
                    Date <Text style={{ color: 'red' }}>*</Text>
                </Text>
                <TouchableOpacity onPress={() => setShowPicker(true)} style={styles.input}>
                    <Text style={{ color: date ? '#000' : '#888' }}>
                        {date ? date.toLocaleDateString() + ' • ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Select Date'}
                    </Text>
                </TouchableOpacity>

            </View>

            {showPicker && (
                <DateTimePicker
                    value={date || new Date()}
                    mode="date"
                    display="default"
                    onChange={(event, selectedDate) => {
                        setShowPicker(false);
                        if (selectedDate) setDate(selectedDate);
                    }}
                />
            )}

            <View style={{ marginBottom: 12 }}>
                <Text style={{ fontSize: 14, color: '#1B2333', marginBottom: 4 }}>
                    Amount <Text style={{ color: 'red' }}>*</Text>
                </Text>
                <TextInput
                    placeholder="Enter amount"
                    keyboardType="numeric"
                    style={[styles.input, amountError ? { borderColor: 'red' } : null]}
                    value={amount}
                    onChangeText={setAmount}
                />
                {amountError ? <Text style={{ color: 'red', fontSize: 12 }}>{amountError}</Text> : null}
            </View>


            <View style={{ marginBottom: 12 }}>
                <Text style={{ fontSize: 14, color: '#1B2333', marginBottom: 4 }}>
                    Title <Text style={{ color: 'red' }}>*</Text>
                </Text>
                <TextInput
                    placeholder="Enter title"
                    style={styles.input}
                    value={title}
                    onChangeText={setTitle}
                />
            </View>

            <TextInput
                placeholder="Description"
                style={styles.input}
                value={description}
                onChangeText={setDescription}
            />

            <TouchableOpacity style={styles.button} onPress={handleAddExpense}>
                <Text style={styles.buttonText}>Save Expense</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        backgroundColor: '#F5F6FA',
    },
    heading: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 20,
        alignSelf: 'center',
        color: '#1B2333',
    },
    input: {
        borderWidth: 1,
        borderColor: '#aaa',
        padding: 12,
        borderRadius: 10,
        marginBottom: 12,
        backgroundColor: '#fff',
    },
    button: {
        backgroundColor: '#6558F5',
        padding: 15,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 10,
    },
    buttonText: {
        color: '#1B2333',
        fontWeight: 'bold',
        fontSize: 16,
    },
});
