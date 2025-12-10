export default {
    "expo": {
        "name": "Message Admin",
        "slug": "message-admin",
        "version": "1.0.0",
        "orientation": "portrait",
        "icon": "./assets/icon.png",
        "userInterfaceStyle": "light",
        "newArchEnabled": true,
        "splash": {
            "image": "./assets/splash-icon.png",
            "resizeMode": "contain",
            "backgroundColor": "#1976D2"
        },
        "ios": {
            "supportsTablet": true,
            "bundleIdentifier": "com.sealetters.admin"
        },
        "android": {
            "adaptiveIcon": {
                "foregroundImage": "./assets/adaptive-icon.png",
                "backgroundColor": "#1976D2"
            },
            "edgeToEdgeEnabled": true,
            "package": "com.sealetters.admin"
        },
        "web": {
            "favicon": "./assets/favicon.png"
        },
        "extra": {
            "EXPO_PUBLIC_ADMIN_PASSWORD": process.env.EXPO_PUBLIC_ADMIN_PASSWORD,
            "EXPO_PUBLIC_IS_DEVELOPMENT": process.env.EXPO_PUBLIC_IS_DEVELOPMENT,
            "eas": {
                "projectId": "9ea0a000-1ce2-4e90-af6b-939585b55b2e"
            }
        }
    }
};