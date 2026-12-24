import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { auth } from '@/app/fireconfig';
import { signOut } from 'firebase/auth';

export default function DropdownMenu() {
    const [visible, setVisible] = useState(false);
    const router = useRouter();

    // const handleSettings = () => {
    //     setVisible(false);
    //     router.push('../settings');
    // };

    const handleLogout = async () => {
        setVisible(false);
        try {
            await signOut(auth);
            router.replace('/Signin');
        } catch (error) {
            Alert.alert('Logout Error', 'Failed to sign out. Please try again.');
            console.error('Logout error:', error);
        }
    };

    return (
        <View style={styles.container}>
            <TouchableOpacity
                onPress={() => setVisible(!visible)}
                style={styles.bubbleButton}
                accessibilityLabel="Open account menu"
                accessibilityRole="button"
            >
                <Ionicons name="menu" size={24} color="#1B2333" />
            </TouchableOpacity>

            {visible && (
                <View style={styles.menu}>
                    {/* Only keep the Logout option */}
                    <TouchableOpacity
                        onPress={handleLogout}
                        style={styles.menuItem}
                    >
                        <Text style={styles.menuText}>Logout</Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
}


const styles = StyleSheet.create({
    container: {
        position: 'relative',
        marginRight: 16,
    },
    menu: {
        position: 'absolute',
        right: 0,
        top: 38,
        backgroundColor: '#FFFFFF',
        borderRadius: 10,
        paddingVertical: 4,
        width: 124,
        borderWidth: 1,
        borderColor: '#E5ECE9',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 8,
        elevation: 4,
        zIndex: 100,
    },
    menuItem: {
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    menuText: {
        color: '#C2414D',
        fontSize: 14,
        fontWeight: '600',
    },
    bubbleButton: {
        backgroundColor: 'white',
        borderRadius: 24,
        padding: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 5,
    }
});