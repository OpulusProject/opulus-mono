import { getRouteApi } from '@tanstack/react-router';
import { useCallback } from 'react';

import type { OverviewSearch } from './searchSchema';

const route = getRouteApi('/_authenticated/spending/');

/** The overview's accounts filter, read from and written to the URL. */
export function useOverviewSearch() {
  const search = route.useSearch();
  const navigate = route.useNavigate();

  const update = useCallback(
    (changes: Partial<OverviewSearch>) => {
      void navigate({
        search: (previous) =>
          Object.fromEntries(
            Object.entries({ ...previous, ...changes }).filter(
              ([, value]) =>
                value !== undefined &&
                !(Array.isArray(value) && value.length === 0)
            )
          ),
        replace: true,
      });
    },
    [navigate]
  );

  return { search, update };
}
