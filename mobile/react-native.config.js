/**
 * React Native autolinking. The store helper leaves the native modules a store
 * does not allow out of that store's Android build (APP_STORE, see eas.json and
 * store-compliance.json): AdMob on Huawei, HONOR and Tencent, for example.
 */
module.exports = require('mobile-app-multiplatform-compliance/react-native-config')({ projectRoot: __dirname });
