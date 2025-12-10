import Constants from 'expo-constants';

// Get environment variables
const getEnvVar = (key: string, defaultValue: string = ''): string => {
  return Constants.expoConfig?.extra?.[key] || process.env[key] || defaultValue;
};

const getBooleanEnvVar = (key: string, defaultValue: boolean = false): boolean => {
  const value = getEnvVar(key);
  if (value === 'true') return true;
  if (value === 'false') return false;
  return defaultValue;
};

// Configuration for the admin app
export const config = {
  // Development mode from environment variable
  isDevelopment: getBooleanEnvVar('EXPO_PUBLIC_IS_DEVELOPMENT', true),
  
  // API Base URL from environment variable
  apiBaseUrl: getEnvVar('EXPO_PUBLIC_API_BASE_URL', 'http://localhost:8334/api/admin'),
  
  // Admin password from environment variable
  adminPassword: getEnvVar('EXPO_PUBLIC_ADMIN_PASSWORD', 'your_admin_password_here')
};

// Get the current API base URL
export const getApiBaseUrl = () => {
  return config.apiBaseUrl;
};