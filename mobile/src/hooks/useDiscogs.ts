import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState, AppDispatch } from '../store';
import { searchRecord } from '../store/searchRecord';
import { RecordInfo } from '../types/record';

export function useDiscogs() {
  const dispatch = useDispatch<AppDispatch>();
  const { discogsLoading, discogsError, discogsResults, mediaLoading, mediaError, mediaLinks } =
    useSelector((state: RootState) => state.record);

  /** Discogs lookup, then media search (see searchRecord). */
  const fetchAll = useCallback((info: RecordInfo) => dispatch(searchRecord(info)), [dispatch]);

  return {
    discogsLoading, discogsError, discogsResults,
    mediaLoading, mediaError, mediaLinks,
    fetchAll,
  };
}
