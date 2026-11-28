import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { StyleSheet, Text, View, useWindowDimensions, type ColorValue } from 'react-native';

import { colors, fonts, shadows } from '@/design/tokens';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

function TabIcon({
  name,
  color,
  focused,
}: {
  name: IoniconName;
  color: ColorValue;
  focused: boolean;
}) {
  return (
    <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
      <Ionicons color={focused ? colors.white : color} name={name} size={20} />
    </View>
  );
}

function TabLabel({ text, color }: { text: string; color: ColorValue }) {
  const { width } = useWindowDimensions();
  return (
    <Text
      accessible={false}
      allowFontScaling={false}
      numberOfLines={1}
      style={[styles.label, width <= 340 && styles.labelSmall, { color }]}>
      {width <= 340 && text === 'Recuerdos' ? 'Memorias' : text}
    </Text>
  );
}

export default function MainTabsLayout() {
  return (
    <Tabs
      initialRouteName="today"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.navy,
        tabBarInactiveTintColor: '#7B858E',
        tabBarLabelStyle: styles.label,
        tabBarStyle: styles.tabBar,
        tabBarItemStyle: styles.item,
        tabBarHideOnKeyboard: true,
      }}>
      <Tabs.Screen
        name="today"
        options={{
          title: 'Hoy',
          tabBarAccessibilityLabel: 'Hoy',
          tabBarLabel: ({ color }) => <TabLabel text="Hoy" color={color} />,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} name="home-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="journey"
        options={{
          title: 'Mi Camino',
          tabBarAccessibilityLabel: 'Mi Camino',
          tabBarLabel: ({ color }) => <TabLabel text="Camino" color={color} />,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} name="trail-sign-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="pray"
        options={{
          title: 'Orar',
          tabBarAccessibilityLabel: 'Orar',
          tabBarLabel: ({ color }) => <TabLabel text="Orar" color={color} />,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} name="heart-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="memories"
        options={{
          title: 'Recuerdos',
          tabBarAccessibilityLabel: 'Recuerdos',
          tabBarLabel: ({ color }) => <TabLabel text="Recuerdos" color={color} />,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} name="images-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: 'Para mí',
          tabBarAccessibilityLabel: 'Para mí',
          tabBarLabel: ({ color }) => <TabLabel text="Para mí" color={color} />,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} name="person-outline" />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    minHeight: 84,
    paddingTop: 7,
    paddingBottom: 8,
    backgroundColor: 'rgba(255,252,246,0.98)',
    borderTopColor: 'rgba(229,217,199,0.88)',
    borderTopWidth: 1,
    ...shadows.soft,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 12,
  },
  item: {
    paddingTop: 1,
  },
  labelSmall: { fontSize: 12, letterSpacing: -0.65 },
  label: {
    fontFamily: fonts.bodySemibold,
    fontSize: 12,
    letterSpacing: -0.25,
    marginTop: 1,
    textAlign: 'center',
    includeFontPadding: false,
    lineHeight: 14,
    minHeight: 28,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: colors.navy,
  },
});
