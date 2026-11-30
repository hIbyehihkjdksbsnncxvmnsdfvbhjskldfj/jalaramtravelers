import { useEffect } from 'react';

/**
 * Custom hook to dynamically set document title
 */
export function useDocumentTitle(title) {
  useEffect(() => {
    const baseTitle = 'Jalaram Travelers - Your Trusted Travel Partner';
    document.title = title ? `${title} | Jalaram Travelers` : baseTitle;
  }, [title]);
}
