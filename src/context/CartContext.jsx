import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { PACK_FLAVORS } from '../data/pack';
import {
  addPackToItems,
  computeCartTotals,
  loadCartItems,
  removeCartItemById,
  saveCartItems,
  setCartItemQty,
} from '../lib/cartLogic';

const CART_STORAGE_KEY = 'fokus_cart_items_v1';

const PRICE_BY_ID = PACK_FLAVORS.reduce((acc, f) => {
  acc[f.id] = f.price;
  return acc;
}, {});

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() =>
    typeof window !== 'undefined' ? loadCartItems(window.localStorage, CART_STORAGE_KEY) : []
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isOrderOpen, setIsOrderOpen] = useState(false);

  const cartTagElRef = useRef(null);
  const orderReturnFocusRef = useRef(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      saveCartItems(window.localStorage, CART_STORAGE_KEY, items);
    }
  }, [items]);

  // Raise DropCanvas z-index above overlays while Drawer or OrderPopup is open
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const isAnyOpen = isDrawerOpen || isOrderOpen;
    document.documentElement.style.setProperty('--z-drop-canvas', isAnyOpen ? '1400' : '35');
    return () => {
      document.documentElement.style.setProperty('--z-drop-canvas', '35');
    };
  }, [isDrawerOpen, isOrderOpen]);

  const registerCartTagRef = useCallback((el) => {
    cartTagElRef.current = el;
  }, []);

  const addPack = useCallback((counts) => {
    setItems((prev) => addPackToItems(prev, counts));
  }, []);

  const setQty = useCallback((id, qty) => {
    setItems((prev) => setCartItemQty(prev, id, qty));
  }, []);

  const removeItem = useCallback((id) => {
    setItems((prev) => removeCartItemById(prev, id));
  }, []);

  const openDrawer = useCallback(() => {
    setIsDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false);
  }, []);

  const openOrderPopup = useCallback((returnEl = null) => {
    if (returnEl) {
      orderReturnFocusRef.current = returnEl;
    }
    setIsOrderOpen(true);
  }, []);

  const closeOrderPopup = useCallback(() => {
    setIsOrderOpen(false);
  }, []);

  const { itemCount, total } = useMemo(
    () => computeCartTotals(items, PRICE_BY_ID),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      addPack,
      setQty,
      removeItem,
      total,
      itemCount,
      cartCount: itemCount,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      isOrderOpen,
      openOrderPopup,
      closeOrderPopup,
      cartTagElRef,
      registerCartTagRef,
      orderReturnFocusRef,
    }),
    [
      items,
      addPack,
      setQty,
      removeItem,
      total,
      itemCount,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      isOrderOpen,
      openOrderPopup,
      closeOrderPopup,
      registerCartTagRef,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return ctx;
}
