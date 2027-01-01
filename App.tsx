import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { changed, getKv, migrate, useLive } from './src/data/db';
import { getProfile, reloadFoods, saveProfile } from './src/data/store';
import { AddFood, CopyMeal, PickFood } from './src/screens/AddFood';
import { CoachTab } from './src/screens/Coach';
import { FoodTab } from './src/screens/Food';
import { CustomFood, LogFood, Quick } from './src/screens/LogFood';
import { PlanTab, Shopping } from './src/screens/Plan';
import { ProfileForm } from './src/screens/ProfileForm';
import { PriceEdit, Prices, Recipe, Recipes } from './src/screens/Recipes';
import { BackupScreen, EditProfile, Sources, YouTab } from './src/screens/You';
import { WeightScreen } from './src/screens/Weight';
import { Icon, IconName } from './src/ui/kit';
import { Routes } from './src/ui/nav';
import { C, setTheme } from './src/ui/theme';
import { ToastHost } from './src/ui/toast';

migrate();
reloadFoods();

const Stack = createNativeStackNavigator<Routes>();
const Tab = createBottomTabNavigator();
const icon = (name: IconName) => ({ color }: { color: string }) => <Icon name={name} color={color} />;

/** Changing the look rebuilds every screen, so the open tab is remembered here. */
let openTab = 'Food';
/** Kept outside App: defined inside, every database change would rebuild the tabs. */
function Tabs() {
  return (
    <Tab.Navigator initialRouteName={openTab} screenListeners={({ route }) => ({ focus: () => { openTab = route.name; } })} screenOptions={{ headerShown: false, tabBarActiveTintColor: C.mango, tabBarInactiveTintColor: C.dim, tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line }, tabBarLabelStyle: { fontSize: 13, fontWeight: '600' } }}>
      <Tab.Screen name="Food" component={FoodTab} options={{ tabBarIcon: icon('food') }} />
      <Tab.Screen name="Plan" component={PlanTab} options={{ tabBarIcon: icon('plan') }} />
      <Tab.Screen name="Coach" component={CoachTab} options={{ tabBarIcon: icon('coach') }} />
      <Tab.Screen name="You" component={YouTab} options={{ tabBarIcon: icon('you') }} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [fonts] = useFonts({
    'Bricolage-Bold': require('@expo-google-fonts/bricolage-grotesque/700Bold/BricolageGrotesque_700Bold.ttf'),
    'Bricolage-ExtraBold': require('@expo-google-fonts/bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf'),
  });
  const profile = useLive(getProfile);
  const theme = useLive(() => getKv<'dark' | 'light'>('theme') ?? 'dark');
  setTheme(theme);
  useEffect(() => { const h = AppState.addEventListener('change', (s) => { if (s === 'active') changed(); }); return () => h.remove(); }, []);
  if (!fonts) return null;
  return (
    <SafeAreaProvider key={theme} style={{ backgroundColor: C.bg }}>
      <StatusBar style={C.bar} />
      {!profile ? <ProfileForm start={null} onDone={(p) => saveProfile(p, 'Your starting target.')} /> : (
        <NavigationContainer theme={{ ...DarkTheme, dark: theme === 'dark', colors: { ...DarkTheme.colors, background: C.bg, card: C.card, text: C.text, border: C.line, primary: C.mango } }}>
          <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
            <Stack.Screen name="Tabs" component={Tabs} />
            <Stack.Screen name="AddFood" component={AddFood} /><Stack.Screen name="PickFood" component={PickFood} /><Stack.Screen name="LogFood" component={LogFood} />
            <Stack.Screen name="Quick" component={Quick} /><Stack.Screen name="Copy" component={CopyMeal} /><Stack.Screen name="CustomFood" component={CustomFood} />
            <Stack.Screen name="Recipes" component={Recipes} /><Stack.Screen name="Recipe" component={Recipe} /><Stack.Screen name="Prices" component={Prices} /><Stack.Screen name="Price" component={PriceEdit} />
            <Stack.Screen name="Shopping" component={Shopping} /><Stack.Screen name="EditProfile" component={EditProfile} /><Stack.Screen name="Weight" component={WeightScreen} /><Stack.Screen name="Backup" component={BackupScreen} /><Stack.Screen name="Sources" component={Sources} />
          </Stack.Navigator>
        </NavigationContainer>
      )}
      <ToastHost />
    </SafeAreaProvider>
  );
}
