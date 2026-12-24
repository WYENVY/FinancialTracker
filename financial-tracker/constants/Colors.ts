/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

const tintColorLight = '#6558F5';
const tintColorDark = '#A99FFF';

export const Colors = {
  light: {
    text: '#1B2333',
    background: '#F5F6FA',
    tint: tintColorLight,
    icon: '#7B8496',
    tabIconDefault: '#7B8496',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#F5F6FA',
    background: '#1B2333',
    tint: tintColorDark,
    icon: '#A8B0C0',
    tabIconDefault: '#A8B0C0',
    tabIconSelected: tintColorDark,
  },
};
