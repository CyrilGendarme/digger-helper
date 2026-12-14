import { configureStore } from '@reduxjs/toolkit';
import captureReducer from './slices/captureSlice';
import recordReducer from './slices/recordSlice';
import settingsReducer from './slices/settingsSlice';
import preferencesReducer from './slices/preferencesSlice';

export const store = configureStore({
  reducer: {
    settings: settingsReducer,
    preferences: preferencesReducer,
    capture: captureReducer,
    record: recordReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
