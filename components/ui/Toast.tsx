"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle, AlertCircle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";
type ToastItem = { id: string; message: string; type: ToastType };

type ToastContextValue = {
  toast: (message: string, type?: ToastType) => void;
};

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
  }, []);

  const toast = useCallback((message: string, type: ToastType = "success") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems(prev => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setItems(prev => prev.filter(i => i.id !== id));
    }, 3500);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-5 right-5 z-[80] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      >
        {items.map(item => (
          <div
            key={item.id}
            role="status"
            className="pointer-events-auto glass px-4 py-3 flex items-center gap-3 animate-fade-in-up text-sm shadow-2xl"
            style={{
              borderColor:
                item.type === "error"
                  ? "rgba(220,38,38,0.5)"
                  : item.type === "info"
                  ? "rgba(37,99,235,0.45)"
                  : "rgba(34,199,126,0.45)",
            }}
          >
            {item.type === "success" && <CheckCircle size={16} className="text-green-400 flex-shrink-0" />}
            {item.type === "error" && <AlertCircle size={16} className="text-danger-text flex-shrink-0" />}
            {item.type === "info" && <Info size={16} className="text-info-text flex-shrink-0" />}
            <span className="flex-1 text-text-primary">{item.message}</span>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="p-1 text-text-muted hover:text-text-primary rounded-lg min-h-0 min-w-0"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
