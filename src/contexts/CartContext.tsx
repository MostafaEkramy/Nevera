import React, { createContext, useContext, useEffect, useState } from 'react';
import type { CartItem, Product } from '@/types';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

interface CartContextType {
  items: CartItem[];
  addItem: (product: Product, quantity?: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  addMultipleItems: (products: { product: Product; quantity: number }[]) => void;
  itemCount: number;
  subtotal: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = 'nevera-cart';

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const compact = items.map(({ product, quantity }) => {
        const { thumbnail, images, ...details } = product;
        return { product: { ...details, images: thumbnail ? [thumbnail] : images?.slice(0, 1) ?? [] }, quantity };
      });
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(compact));
    } catch (e) {
      if (import.meta.env.DEV) console.error('Failed to save cart to localStorage:', e);
    }
  }, [items]);

  const addItem = (product: Product, quantity = 1) => {
    if (product.stock <= 0) {
      toast.error(t('store.outOfStock'), { id: `out-of-stock-${product.id}` });
      return;
    }

    let isOverStock = false;

    setItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        const newQty = existing.quantity + quantity;
        if (newQty > product.stock) {
          isOverStock = true;
          return prev.map((item) =>
            item.product.id === product.id ? { ...item, quantity: product.stock } : item
          );
        }
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: newQty } : item
        );
      }
      return [...prev, { product, quantity: Math.min(quantity, product.stock) }];
    });

    if (isOverStock) {
      toast.error(`${t('store.lowStock')} (${product.stock})`, { id: `cart-stock-${product.id}` });
    } else {
      toast.success(t('toast.productAdded'), { id: `cart-add-${product.id}` });
    }
  };

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((item) => item.product.id !== productId));
    toast.success(t('toast.productRemoved'), { id: `cart-remove-${productId}` });
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(productId);
      return;
    }

    setItems((prev) =>
      prev.map((item) => {
        if (item.product.id === productId) {
          if (quantity > item.product.stock) {
            toast.error(`${t('store.lowStock')} (${item.product.stock})`);
            return { ...item, quantity: item.product.stock };
          }
          return { ...item, quantity };
        }
        return item;
      })
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const addMultipleItems = (newItems: { product: Product; quantity: number }[]) => {
    let addedCount = 0;
    setItems((prev) => {
      const next = [...prev];
      for (const { product, quantity } of newItems) {
        if (product.stock <= 0) continue;
        const idx = next.findIndex((item) => item.product.id === product.id);
        if (idx > -1) {
          const newQty = Math.min(next[idx].quantity + quantity, product.stock);
          next[idx] = { ...next[idx], quantity: newQty };
        } else {
          next.push({ product, quantity: Math.min(quantity, product.stock) });
        }
        addedCount++;
      }
      return next;
    });
    if (addedCount > 0) {
      toast.success(`${addedCount} ${t('store.addToCart')}`);
    }
  };

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        addMultipleItems,
        itemCount,
        subtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};

export default CartContext;
