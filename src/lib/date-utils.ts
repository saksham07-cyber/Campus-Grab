import { Timestamp } from 'firebase/firestore';

export function formatDate(date: any): string {
  if (!date) return '';
  
  // If it's a Firestore Timestamp
  if (date instanceof Timestamp || (date && typeof date.toDate === 'function')) {
    return date.toDate().toLocaleDateString();
  }
  
  // If it's already a Date object
  if (date instanceof Date) {
    return date.toLocaleDateString();
  }
  
  // If it's a string or number
  try {
    return new Date(date).toLocaleDateString();
  } catch (e) {
    return String(date);
  }
}

export function formatTime(date: any): string {
  if (!date) return '';
  
  let d: Date;
  if (date instanceof Timestamp || (date && typeof date.toDate === 'function')) {
    d = date.toDate();
  } else if (date instanceof Date) {
    d = date;
  } else {
    try {
      d = new Date(date);
    } catch (e) {
      return String(date);
    }
  }
  
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
