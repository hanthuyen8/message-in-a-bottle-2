import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar } from 'expo-status-bar';
import { Text } from 'react-native';

import { MessagesScreen } from './src/screens/MessagesScreen';
import { StatisticsScreen } from './src/screens/StatisticsScreen';
import { RepliesScreen } from './src/screens/RepliesScreen';
import { AllRepliesScreen } from './src/screens/AllRepliesScreen';
import { MessageDetailScreen } from './src/screens/MessageDetailScreen';
import { FeedbackScreen } from './src/screens/FeedbackScreen';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

// Simple icon component since we don't need complex icons
const TabIcon = ({ name, focused }: { name: string; focused: boolean }) => (
  <Text style={{ fontSize: 20, color: focused ? '#1976D2' : '#666' }}>
    {name === 'Messages' ? '💬' : 
     name === 'Replies' ? '💭' : 
     name === 'Feedback' ? '📧' : '📊'}
  </Text>
);

// Messages Stack Navigator
const MessagesStack = () => (
  <Stack.Navigator
    screenOptions={{
      headerStyle: {
        backgroundColor: '#1976D2',
      },
      headerTintColor: '#fff',
      headerTitleStyle: {
        fontWeight: 'bold',
      },
    }}
  >
    <Stack.Screen 
      name="MessagesList" 
      component={MessagesScreen} 
      options={{ title: 'Messages' }}
    />
    <Stack.Screen 
      name="Replies" 
      component={RepliesScreen}
      options={{ title: 'Replies' }}
    />
    <Stack.Screen 
      name="MessageDetail" 
      component={MessageDetailScreen}
      options={{ title: 'Message Details' }}
    />
  </Stack.Navigator>
);

export default function App() {
  return (
    <>
      <StatusBar style="dark" />
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            tabBarIcon: ({ focused }) => (
              <TabIcon name={route.name} focused={focused} />
            ),
            tabBarActiveTintColor: '#1976D2',
            tabBarInactiveTintColor: '#666',
            tabBarStyle: {
              backgroundColor: '#fff',
              borderTopColor: '#e0e0e0',
              borderTopWidth: 1,
            },
            headerStyle: {
              backgroundColor: '#1976D2',
            },
            headerTintColor: '#fff',
            headerTitleStyle: {
              fontWeight: 'bold',
            },
          })}
        >
          <Tab.Screen
            name="Messages"
            component={MessagesStack}
            options={{
              title: 'Messages',
              tabBarLabel: 'Messages',
              headerShown: false,
            }}
          />
          <Tab.Screen
            name="Replies"
            component={AllRepliesScreen}
            options={{
              title: 'All Replies',
              tabBarLabel: 'Replies',
            }}
          />
          <Tab.Screen
            name="Feedback"
            component={FeedbackScreen}
            options={{
              title: 'User Feedback',
              tabBarLabel: 'Feedback',
            }}
          />
          <Tab.Screen
            name="Statistics"
            component={StatisticsScreen}
            options={{
              title: 'Statistics',
              tabBarLabel: 'Stats',
            }}
          />
        </Tab.Navigator>
      </NavigationContainer>
    </>
  );
}
