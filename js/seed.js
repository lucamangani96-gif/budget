// Dati iniziali al primo avvio (tutto modificabile in seguito).
export const COLORS = [
  '#FF3B30', '#FF9500', '#FFCC00', '#34C759', '#00C7BE', '#30B0C7',
  '#32ADE6', '#007AFF', '#5856D6', '#AF52DE', '#FF2D55', '#A2845E', '#8E8E93',
];

export const EMOJIS = [
  '🛒', '🏠', '💡', '🚗', '⛽', '🚆', '🍽️', '☕', '🍕', '🎉', '🎬', '🎮',
  '🩺', '💊', '👕', '💇', '📺', '📱', '🎁', '✈️', '🏖️', '📚', '🎓', '🐾',
  '👶', '🏋️', '⚽', '🔧', '🧾', '🏛️', '💼', '💰', '↩️', '📈', '🏦', '💳',
  '💶', '🪙', '🅿️', '🧧', '❤️', '📦',
];

export const DEFAULT_ACCOUNTS = [
  { name: 'Contanti', icon: '💶', color: '#34C759' },
  { name: 'Bancomat', icon: '💳', color: '#007AFF' },
  { name: 'Conto corrente (Bonifico)', icon: '🏦', color: '#5856D6' },
  { name: 'PayPal', icon: '🅿️', color: '#32ADE6' },
  { name: 'Satispay', icon: '📱', color: '#FF3B30' },
];

export const DEFAULT_CATEGORIES = [
  // Uscite
  { name: 'Spesa', icon: '🛒', color: '#34C759', type: 'expense' },
  { name: 'Casa', icon: '🏠', color: '#FF9500', type: 'expense' },
  { name: 'Bollette', icon: '💡', color: '#FFCC00', type: 'expense' },
  { name: 'Trasporti', icon: '🚗', color: '#007AFF', type: 'expense' },
  { name: 'Ristoranti', icon: '🍽️', color: '#FF3B30', type: 'expense' },
  { name: 'Svago', icon: '🎉', color: '#AF52DE', type: 'expense' },
  { name: 'Salute', icon: '🩺', color: '#FF2D55', type: 'expense' },
  { name: 'Abbigliamento', icon: '👕', color: '#5856D6', type: 'expense' },
  { name: 'Abbonamenti', icon: '📺', color: '#30B0C7', type: 'expense' },
  { name: 'Viaggi', icon: '✈️', color: '#32ADE6', type: 'expense' },
  { name: 'Regali', icon: '🎁', color: '#FF2D55', type: 'expense' },
  { name: 'Istruzione', icon: '📚', color: '#A2845E', type: 'expense' },
  { name: 'Animali', icon: '🐾', color: '#A2845E', type: 'expense' },
  { name: 'Altro', icon: '📦', color: '#8E8E93', type: 'expense' },
  // Entrate
  { name: 'Stipendio', icon: '💼', color: '#34C759', type: 'income' },
  { name: 'Bonus / Extra', icon: '💰', color: '#00C7BE', type: 'income' },
  { name: 'Rimborsi', icon: '↩️', color: '#007AFF', type: 'income' },
  { name: 'Investimenti', icon: '📈', color: '#5856D6', type: 'income' },
  { name: 'Altre entrate', icon: '📦', color: '#8E8E93', type: 'income' },
];
