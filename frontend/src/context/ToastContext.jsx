import { createContext, useCallback, useContext, useState } from "react";

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const show = useCallback((message, type = "success") => {
    const id = crypto.randomUUID();
    setToasts((all) => [...all, { id, message, type }]);
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), 5000);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="fixed bottom-4 left-4 right-4 z-[2000] flex flex-col items-end gap-2 sm:left-auto sm:w-96" aria-live="polite">
        {toasts.map((t) => (
          <p key={t.id} role={t.type === "error" ? "alert" : "status"}
            className={`w-full rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${t.type === "error" ? "bg-rose-700" : "bg-slate-900"}`}>
            {t.message}
          </p>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
