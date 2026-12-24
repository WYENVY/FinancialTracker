import React from 'react';
import { View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import HomePage from '@/app/pages/Home';
import TransactionsScreen from '@/app/pages/Transactions';
import BudgetScreen from '@/app/pages/Budgets';
import ExpensesScreen from '@/app/pages/Expenses';
// import GoalsScreen from '@/app/pages/Goals';
import AnalysisScreen from '@/app/pages/Analysis';
import FoodScreen from '@/app/pages/categories/Food';
import TransportScreen from '@/app/pages/categories/Transport';
import GroceriesScreen from '@/app/pages/categories/Groceries';
import EntertainmentScreen from '@/app/pages/categories/Entertainment';
import RentScreen from '@/app/pages/categories/Rent';
import GiftScreen from '@/app/pages/categories/Gifts';
import IncomeScreen from '@/app/pages/categories/Income';
import GoalScreen from '@/app/pages/categories/Goals';
import AddCategoryScreen from '@/app/pages/categories/AddCategoryScreen';
import CustomCategoryExpensesScreen from '@/app/pages/categories/CustomCategoryExpensesScreen';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

const ExpensesStackNav = createNativeStackNavigator();

function ExpensesStack() {
    return (
        <ExpensesStackNav.Navigator>
            <ExpensesStackNav.Screen
                name="ExpensesMain"
                component={ExpensesScreen}
                options={{ headerShown: false }}
            />
            <ExpensesStackNav.Screen
                name="Food"
                component={FoodScreen}
                options={{ headerShown: false }}
            />
            <ExpensesStackNav.Screen
                name="Transport"
                component={TransportScreen}
                options={{ headerShown: false }}
            />
            <ExpensesStackNav.Screen
                name="Entertainment"
                component={EntertainmentScreen}
                options={{ headerShown: false }}
            />
            <ExpensesStackNav.Screen
                name="Groceries"
                component={GroceriesScreen}
                options={{ headerShown: false }}
            />
            <ExpensesStackNav.Screen
                name="Rent"
                component={RentScreen}
                options={{ headerShown: false }}
            />
            <ExpensesStackNav.Screen
                name="Gifts"
                component={GiftScreen}
                options={{ headerShown: false }}
            />
            <ExpensesStackNav.Screen
                name="Income"
                component={IncomeScreen}
                options={{ headerShown: false }}
            />
            <ExpensesStackNav.Screen
                name="Goals"
                component={GoalScreen}
                options={{ headerShown: false }}
            />
            <ExpensesStackNav.Screen
                name="AddCategory"
                component={AddCategoryScreen}
                options={{
                    title: 'Add Category',
                    headerStyle: { backgroundColor: '#6558F5' },
                    headerTintColor: '#fff'
                }}
            />
            <ExpensesStackNav.Screen
                name="CustomCategory"
                component={CustomCategoryExpensesScreen}
                options={({ route }) => {
                    const categoryName = route?.params?.categoryName;
                    return {
                        title: categoryName ?? 'Category',
                        headerStyle: { backgroundColor: '#6558F5' },
                        headerTintColor: '#fff',
                    };
                }}
            />


        </ExpensesStackNav.Navigator>
    );
}

const Tab = createBottomTabNavigator();

const getTabIcon = (routeName, focused) => {
    const iconMap = {
        Overview: 'home',
        Analysis: 'stats-chart',
        Expenses: 'card',
        Transactions: 'cash',
        Budgets: 'pie-chart'
    };

    return (
        <View style={{
            backgroundColor: focused ? '#1B2333' : 'transparent',
            width: 44,
            height: 44,
            borderRadius: 14,
            justifyContent: 'center',
            alignItems: 'center',
            marginTop: 4,
        }}>
            <Ionicons
                name={iconMap[routeName]}
                size={23}
                color={focused ? '#FFFFFF' : '#667085'}
            />
        </View>
    );
};

export default function HomeScreen() {
    return (
        <View style={{ flex: 1, backgroundColor: '#6558F5' }}>
            <Tab.Navigator
                screenOptions={({ route }) => ({
                    tabBarIcon: ({ focused }) => getTabIcon(route.name, focused),
                    tabBarLabel: '',
                    tabBarAccessibilityLabel: `${route.name} tab`,
                    tabBarActiveTintColor: '#1B2333',
                    tabBarInactiveTintColor: '#1B2333',
                    tabBarStyle: {
                        backgroundColor: '#FFFFFF',
                        borderTopWidth: 0,
                        paddingBottom: 8,
                        paddingTop: 8,
                        height: 68,
                        borderTopLeftRadius: 24,
                        borderTopRightRadius: 24,
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        bottom: 0,
                        elevation: 0, // Remove shadow on Android
                        shadowOpacity: 0, // Remove shadow on iOS
                    },
                    headerShown: false,
                })}
            >
                <Tab.Screen
                    name="Overview"
                    component={HomePage}
                />
                <Tab.Screen
                    name="Analysis"
                    component={AnalysisScreen}
                />
                <Tab.Screen
                    name="Transactions"
                    component={TransactionsScreen}
                />
                <Tab.Screen
                    name="Budgets"
                    component={BudgetScreen}
                    options={{ tabBarLabel: '' }}
                />
                {/*<Tab.Screen*/}
                {/*    name="Goals"*/}
                {/*    component={GoalsScreen}*/}
                {/*    options={{ tabBarLabel: '' }}*/}
                {/*/>*/}

                <Tab.Screen
                    name="Expenses"
                    component={ExpensesStack}
                />
            </Tab.Navigator>
        </View>
    );
}