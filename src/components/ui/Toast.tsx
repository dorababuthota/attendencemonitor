import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

export type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (message: string, variant?: ToastVariant) => void;
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, variant: ToastVariant = "info") => {
      const id = nextId++;
      setItems((current) => [...current.slice(-4), { id, message, variant }]);
      window.setTimeout(() => remove(id), variant === "error" ? 7000 : 4500);
    },
    [remove],
  );

  const success = useCallback((message: string) => toast(message, "success"), [toast]);
  const error = useCallback((message: string) => toast(message, "error"), [toast]);

  const value = useMemo(() => ({ toast, success, error }), [toast, success, error]);

  const icons = {
    success: <CheckCircle2 className="h-4 w-4 text-brand-600" />,
    error: <AlertCircle className="h-4 w-4 text-rose-600" />,
    info: <Info className="h-4 w-4 text-sky-600" />,
  };
  const borders = {
    success: "border-brand-200",
    error: "border-rose-200",
    info: "border-sky-200",
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-center gap-2 p-4 sm:items-end"
        aria-live="polite"
        aria-atomic="false"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl border bg-white p-3.5 shadow-lift animate-fade-in",
              borders[item.variant],
            )}
            role={item.variant === "error" ? "alert" : "status"}
          >
            <span className="mt-0.5 shrink-0">{icons[item.variant]}</span>
            <p className="flex-1 text-sm leading-relaxed text-slate-700">{item.message}</p>
            <button
              type="button"
              onClick={() => remove(item.id)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
