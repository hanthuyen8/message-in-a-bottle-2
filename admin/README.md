# Message in a Bottle - Admin App

A React Native Expo admin app for managing messages in the Message-in-a-Bottle system.

## Features

- **Messages Management**: View, classify, edit, and delete user messages
- **Statistics Dashboard**: View system statistics (total users, messages)
- **Real-time Updates**: Pull-to-refresh and automatic list updates
- **Pagination**: Efficient loading of large message lists

## Setup Instructions

### 1. Configure Environment Variables

Copy the example environment file and configure your settings:

```bash
cp .env.example .env
```

Edit `.env` and set your values:

```bash
# Your actual admin password (must match server config)
EXPO_PUBLIC_ADMIN_PASSWORD=your_actual_admin_password

# Set to true for local development, false for production
EXPO_PUBLIC_IS_DEVELOPMENT=true
```

**Important**: Never commit your `.env` file to version control. It's automatically excluded via `.gitignore`.

### 2. Install Dependencies

```bash
npm install
```

### 3. Start Development Server

```bash
npm start
```

### 4. Run on Device

- **iOS**: `npm run ios`
- **Android**: `npm run android`
- **Web test**: `NODE_ENV=test npm run web` (for testing)
- **Web prod**: `NODE_ENV=production npm run web` (for testing)
- **Build Android**: `NODE_ENV=production npm run build:android` && `adb install android/app/build/outputs/apk/release/app-release.apk`
- **Build Android**: `npx dotenv -- eas build -p android --profile production --loca`
- **Build Android**: `eas build --platform android --local --profile production`

## App Structure

```
/src
  /api
    - client.ts          # API client with hardcoded auth
    - endpoints.ts       # All API endpoints
  /components
    - MessageCard.tsx    # Message display with action buttons
    - StatCard.tsx       # Statistics display card
  /screens
    - MessagesScreen.tsx # Main messages list
    - StatisticsScreen.tsx # Statistics dashboard
  /types
    - index.ts          # TypeScript type definitions
  /config
    - index.ts          # Configuration (auth, URLs)
```

## Usage

### Messages Screen

- **View Messages**: Scroll through paginated list of all user messages
- **Refresh**: Pull down to refresh the list
- **Classify**: Tap "Gentle" or "Strong" buttons to tag messages
- **Edit**: Tap "Edit" to modify message content
- **Delete**: Tap "Delete" to permanently remove messages

### Statistics Screen

- **View Stats**: Total users and messages count
- **Refresh**: Pull down to refresh statistics
- **Metrics**: Calculated messages per user ratio

## API Integration

The app connects to the admin API endpoints:

- `GET /admin/messages` - List messages with pagination
- `PATCH /admin/messages/:id/classify` - Add classification tags
- `PATCH /admin/messages/:id/content` - Update message content
- `DELETE /admin/messages/:id` - Delete message
- `GET /admin/statistics` - Get system statistics

## Environment Variables

The app uses the following environment variables:

- `EXPO_PUBLIC_ADMIN_PASSWORD`: Admin password for API authentication
- `EXPO_PUBLIC_IS_DEVELOPMENT`: Development mode flag (true/false)

Environment variables are loaded automatically by Expo and accessed via `expo-constants`.

## Security

- Uses Bearer token authentication with environment-configured admin password
- All API calls include proper authorization headers
- No user data is stored locally (except temporary UI state)
- Environment variables keep sensitive data out of source code

## Troubleshooting

### Network Errors

1. Check your admin password in the `.env` file
2. Verify the API server is running
3. Ensure correct environment setting in `.env` (EXPO_PUBLIC_IS_DEVELOPMENT)

### Build Issues

1. Clear cache: `npx expo start --clear`
2. Reinstall dependencies: `rm -rf node_modules && npm install`
3. Update Expo CLI: `npm install -g @expo/cli@latest`

## Development

To modify the app:

1. Edit screen components in `/src/screens/`
2. Modify API calls in `/src/api/endpoints.ts`
3. Update types in `/src/types/index.ts`
4. Customize styling in component StyleSheet sections