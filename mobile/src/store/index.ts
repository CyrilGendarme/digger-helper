import { configureStore } from '@reduxjs/toolkit';
import captureReducer from './slices/captureSlice';
import recordReducer from './slices/recordSlice';
import settingsReducer from './slices/settingsSlice';

export const store = configureStore({
  reducer: {
    settings: settingsReducer,
    capture: captureReducer,
    record: recordReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
